const express = require('express');
const { chromium } = require('playwright');
const { AxeBuilder } = require('@axe-core/playwright');
const cors = require('cors');
const dns = require('dns').promises;
const net = require('net');
const { URL } = require('url');

const app = express();

// Trust proxy only when behind a known reverse proxy (set via env in production)
if (process.env.TRUST_PROXY === 'true') app.set('trust proxy', 1);

// CORS — only allow the API gateway by default (override via SCREENSHOT_CORS_ORIGIN)
const ALLOWED_ORIGINS = (process.env.SCREENSHOT_CORS_ORIGIN || 'http://127.0.0.1:8000,http://localhost:8000')
  .split(',').map(s => s.trim()).filter(Boolean);
app.use(cors({
  origin: (origin, cb) => {
    // Allow requests with no origin (curl, server-to-server) and explicit allowlist
    if (!origin || ALLOWED_ORIGINS.includes(origin)) return cb(null, true);
    return cb(new Error('Not allowed by CORS'));
  },
  credentials: false,
  methods: ['POST', 'GET', 'OPTIONS'],
}));
app.use(express.json({ limit: '256kb' })); // tighter request body cap (was 50mb — DoS vector)

// Simple shared-secret auth so only the API gateway can call us
const SHARED_SECRET = process.env.SCREENSHOT_SHARED_SECRET || '';
app.use((req, res, next) => {
  if (req.path === '/health') return next();
  if (!SHARED_SECRET) return next(); // disabled if not configured (dev)
  const provided = req.header('x-screenshot-secret');
  if (provided !== SHARED_SECRET) return res.status(401).json({ error: 'unauthorized' });
  next();
});

// SSRF guard — block private/loopback/cloud-metadata addresses
const PRIVATE_RANGES_V4 = [
  ['10.0.0.0', 8], ['172.16.0.0', 12], ['192.168.0.0', 16],
  ['127.0.0.0', 8], ['169.254.0.0', 16], ['0.0.0.0', 8],
  ['100.64.0.0', 10], ['198.18.0.0', 15], ['224.0.0.0', 4], ['240.0.0.0', 4],
];
function ipToInt(ip) { return ip.split('.').reduce((a, o) => (a << 8) + parseInt(o, 10), 0) >>> 0; }
function inCidr(ip, base, bits) {
  if (!net.isIPv4(ip) || !net.isIPv4(base)) return false;
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return (ipToInt(ip) & mask) === (ipToInt(base) & mask);
}
function isBlockedAddress(addr) {
  if (net.isIPv6(addr)) {
    const norm = addr.toLowerCase();
    return norm === '::1' || norm.startsWith('fc') || norm.startsWith('fd') || norm.startsWith('fe80');
  }
  if (!net.isIPv4(addr)) return true; // unknown family — block
  return PRIVATE_RANGES_V4.some(([base, bits]) => inCidr(addr, base, bits));
}
async function validateUrlSafe(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') throw new Error('url is required');
  if (rawUrl.length > 2048) throw new Error('url too long');
  let parsed;
  try { parsed = new URL(rawUrl); } catch { throw new Error('invalid url'); }
  if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('only http/https allowed');
  const hostname = parsed.hostname.toLowerCase();
  const blockedHosts = new Set(['localhost', '0.0.0.0', '0', '::', '::1', 'metadata', 'metadata.google.internal']);
  if (blockedHosts.has(hostname)) throw new Error(`blocked host: ${hostname}`);
  // If hostname is already an IP, check directly; else resolve all addresses
  if (net.isIP(hostname)) {
    if (isBlockedAddress(hostname)) throw new Error(`blocked ip: ${hostname}`);
  } else {
    let addrs;
    try { addrs = await dns.lookup(hostname, { all: true }); }
    catch { throw new Error(`dns lookup failed: ${hostname}`); }
    for (const a of addrs) {
      if (isBlockedAddress(a.address)) throw new Error(`hostname resolves to blocked ip: ${a.address}`);
    }
  }
  // Port allowlist
  if (parsed.port && !['80', '443', '8080', '8443'].includes(parsed.port)) {
    throw new Error(`port ${parsed.port} not allowed`);
  }
  return parsed.toString();
}

let browser;

async function getBrowser() {
  if (!browser || !browser.isConnected()) {
    browser = await chromium.launch({
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    });
  }
  return browser;
}

// Cookie banner dismiss selectors
const COOKIE_SELECTORS = [
  '[id*="cookie"] button', '[class*="cookie"] button',
  '[id*="consent"] button', '[class*="consent"] button',
  'button:has-text("Accept")', 'button:has-text("Accept All")',
  'button:has-text("Got it")', 'button:has-text("OK")',
  'button:has-text("I agree")', 'button:has-text("Allow")',
];

async function dismissCookieBanner(page) {
  for (const selector of COOKIE_SELECTORS) {
    try {
      const btn = await page.$(selector);
      if (btn && await btn.isVisible()) {
        await btn.click();
        await page.waitForTimeout(500);
        return true;
      }
    } catch {}
  }
  return false;
}

async function autoScroll(page) {
  await page.evaluate(async () => {
    await new Promise((resolve) => {
      let totalHeight = 0;
      const distance = 400;
      const timer = setInterval(() => {
        window.scrollBy(0, distance);
        totalHeight += distance;
        if (totalHeight >= document.body.scrollHeight) {
          clearInterval(timer);
          resolve();
        }
      }, 100);
      setTimeout(() => { clearInterval(timer); resolve(); }, 15000);
    });
  });
}

app.post('/capture', async (req, res) => {
  const {
    url,
    viewportWidth = 1440,
    viewportHeight = 900,
    deviceScaleFactor = 2,
    fullPage = true,
    mobile = false,
  } = req.body;

  if (!url) return res.status(400).json({ error: 'url is required' });

  // SSRF guard — reject private/loopback/cloud-metadata targets
  let safeUrl;
  try { safeUrl = await validateUrlSafe(url); }
  catch (e) { return res.status(400).json({ error: `url validation failed: ${e.message}` }); }

  const b = await getBrowser();
  const context = await b.newContext({
    viewport: { width: viewportWidth, height: viewportHeight },
    deviceScaleFactor,
    userAgent: mobile
      ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
      : 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  });

  const page = await context.newPage();

  try {
    // Block heavy resources for speed
    await page.route('**/*', (route) => {
      const type = route.request().resourceType();
      if (['media'].includes(type)) return route.abort();
      return route.continue();
    });

    await page.goto(safeUrl, { waitUntil: 'networkidle', timeout: 30000 });
    await dismissCookieBanner(page);

    // Trigger lazy loading
    if (fullPage) {
      await autoScroll(page);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(1000);
    }

    // --- CAPTURE SCREENSHOT ---
    const screenshot = await page.screenshot({ fullPage, type: 'png' });
    const viewportScreenshot = await page.screenshot({ fullPage: false, type: 'png' });

    // --- CAPTURE PERFORMANCE METRICS ---
    const performance = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0];
      const paint = performance.getEntriesByType('paint');
      const fcp = paint.find(e => e.name === 'first-contentful-paint')?.startTime || null;
      return {
        fcp: fcp ? Math.round(fcp) : null,
        ttfb: nav ? Math.round(nav.responseStart) : null,
        domInteractive: nav ? Math.round(nav.domInteractive) : null,
        domComplete: nav ? Math.round(nav.domComplete) : null,
        transferSizeKb: nav ? Math.round(nav.transferSize / 1024) : null,
      };
    });

    // --- CAPTURE DOM DATA ---
    const domData = await page.evaluate(() => {
      const body = document.body;
      const allElements = body.querySelectorAll('*');
      const headings = body.querySelectorAll('h1, h2, h3, h4, h5, h6');
      const links = body.querySelectorAll('a');
      const buttons = body.querySelectorAll('button, [role="button"], input[type="submit"]');
      const images = body.querySelectorAll('img');
      const forms = body.querySelectorAll('form');
      const navItems = body.querySelectorAll('nav a, nav button, [role="navigation"] a');

      // Extract heading hierarchy
      const headingData = Array.from(headings).slice(0, 20).map(h => {
        const style = window.getComputedStyle(h);
        return {
          tag: h.tagName,
          text: h.textContent?.trim().slice(0, 100),
          fontSize: parseFloat(style.fontSize),
          fontWeight: style.fontWeight,
          color: style.color,
          rect: h.getBoundingClientRect().toJSON(),
        };
      });

      // Extract link data (for info scent)
      const linkData = Array.from(links).slice(0, 50).map(a => ({
        text: a.textContent?.trim().slice(0, 100),
        href: a.href,
        rect: a.getBoundingClientRect().toJSON(),
        isVisible: a.offsetParent !== null,
      })).filter(l => l.text && l.isVisible);

      // Extract CTA candidates (buttons + prominent links)
      const ctaData = Array.from(buttons).slice(0, 10).map(btn => {
        const style = window.getComputedStyle(btn);
        return {
          text: btn.textContent?.trim().slice(0, 100),
          tag: btn.tagName,
          rect: btn.getBoundingClientRect().toJSON(),
          backgroundColor: style.backgroundColor,
          color: style.color,
          fontSize: parseFloat(style.fontSize),
          padding: style.padding,
        };
      });

      // Extract text content for readability
      const textContent = body.innerText?.slice(0, 5000) || '';

      // Check for trust signals
      const html = body.innerHTML.toLowerCase();
      const trustSignals = {
        hasTestimonials: /testimonial|review|rating|stars|customer.?said/i.test(html),
        hasSocialProof: /trusted.?by|as.?seen|featured.?in|partner/i.test(html),
        hasSecurityBadge: /ssl|secure|encrypt|privacy|gdpr|soc.?2/i.test(html),
        hasGuarantee: /money.?back|guarantee|free.?trial|no.?credit.?card/i.test(html),
        hasContact: body.querySelector('a[href^="mailto:"], a[href^="tel:"]') !== null,
        hasPrivacyPolicy: body.querySelector('a[href*="privacy"]') !== null,
      };

      // Contrast checks for visible text elements
      const textElements = Array.from(body.querySelectorAll('p, span, a, li, td, th, label, h1, h2, h3, h4, h5, h6'));
      const contrastData = textElements.slice(0, 30).map(el => {
        const style = window.getComputedStyle(el);
        return {
          text: el.textContent?.trim().slice(0, 50),
          color: style.color,
          backgroundColor: style.backgroundColor,
          fontSize: parseFloat(style.fontSize),
          fontWeight: style.fontWeight,
          rect: el.getBoundingClientRect().toJSON(),
        };
      }).filter(e => e.text);

      return {
        elementCount: allElements.length,
        headings: headingData,
        links: linkData,
        ctas: ctaData,
        imageCount: images.length,
        formCount: forms.length,
        navItemCount: navItems.length,
        textContent,
        trustSignals,
        contrastData,
        viewportWidth: window.innerWidth,
        viewportHeight: window.innerHeight,
        pageHeight: document.documentElement.scrollHeight,
        title: document.title,
        metaDescription: document.querySelector('meta[name="description"]')?.content || '',
        hasHeroSection: !!body.querySelector('[class*="hero"], [id*="hero"], section:first-of-type'),
      };
    });

    // --- RUN AXE-CORE ACCESSIBILITY SCAN ---
    let accessibilityResults = null;
    try {
      const axeResults = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();

      accessibilityResults = {
        violations: axeResults.violations.map(v => ({
          id: v.id,
          impact: v.impact,
          description: v.description,
          help: v.help,
          helpUrl: v.helpUrl,
          nodes: v.nodes.slice(0, 5).map(n => ({
            html: n.html?.slice(0, 200),
            target: n.target,
            failureSummary: n.failureSummary,
          })),
        })),
        passes: axeResults.passes.length,
        violationCount: axeResults.violations.length,
        criticalCount: axeResults.violations.filter(v => v.impact === 'critical').length,
        seriousCount: axeResults.violations.filter(v => v.impact === 'serious').length,
        moderateCount: axeResults.violations.filter(v => v.impact === 'moderate').length,
        minorCount: axeResults.violations.filter(v => v.impact === 'minor').length,
      };
    } catch (axeError) {
      console.error('axe-core error:', axeError.message);
    }

    // --- SEND RESPONSE ---
    res.json({
      screenshot: screenshot.toString('base64'),
      viewportScreenshot: viewportScreenshot.toString('base64'),
      domData,
      performance,
      accessibility: accessibilityResults,
      metadata: {
        url: safeUrl,
        capturedAt: new Date().toISOString(),
        viewport: { width: viewportWidth, height: viewportHeight },
        deviceScaleFactor,
        mobile,
      },
    });

  } catch (err) {
    console.error('Capture error:', err.message);
    res.status(500).json({ error: err.message });
  } finally {
    await context.close();
  }
});

app.get('/health', (_, res) => res.json({ status: 'ok', service: 'screenshot' }));

const PORT = process.env.PORT || 8082;
const HOST = process.env.HOST || '127.0.0.1'; // bind to loopback by default — never expose publicly without an explicit override
app.listen(PORT, HOST, () => console.log(`Screenshot service running on http://${HOST}:${PORT}`));
