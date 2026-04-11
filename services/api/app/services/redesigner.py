"""
AI-Powered Website Redesigner
=============================
Takes a website screenshot + identified issues and generates an IMPROVED HTML/CSS version
using Gemini 2.5 Flash with vision. This is the "diagnosis to treatment" feature that
transforms UX analysis from "here's what's wrong" to "here's what it should look like."

Pipeline:
1. Screenshot → Gemini Vision (multimodal)
2. Issues list → structured prompt
3. Gemini generates complete self-contained HTML file
4. Validated, cleaned, returned to frontend
5. Frontend renders in iframe (sandbox="allow-same-origin")
6. Re-analyze the redesigned version for improved scores

Based on:
- Pix2Code (Beltramelli, 2017) — sketch-to-code
- Vercel v0 / Lovable / Bolt.new approaches
- Multimodal LLM code generation best practices
"""

import base64
import re
import logging
from typing import Optional

logger = logging.getLogger(__name__)


def build_redesign_prompt(analysis_data: dict, issues: list[dict], url: str) -> str:
    """Build a structured prompt for Gemini to generate improved HTML/CSS."""
    dom = analysis_data.get("dom_data") or {}
    aesthetics = analysis_data.get("aesthetics") or {}
    design = analysis_data.get("design_metrics") or {}
    perf = analysis_data.get("performance") or {}

    title = dom.get("title", "Website")
    headings = [h.get("text", "")[:80] for h in dom.get("headings", [])[:8] if h.get("text")]
    ctas = [c.get("text", "")[:40] for c in dom.get("ctas", [])[:6] if c.get("text")]
    text_sample = (dom.get("textContent", "") or "")[:1500]
    dominant_colors = [c.get("hex", "") for c in design.get("dominant_colors", [])[:5]]

    # Top issues to fix
    issue_list = []
    for issue in issues[:6]:
        priority = issue.get("priority", "medium").upper()
        problem = issue.get("issue", "")
        issue_list.append(f"- [{priority}] {problem}")
    issues_text = "\n".join(issue_list) if issue_list else "- Improve overall visual hierarchy and clarity"

    primary_color = dominant_colors[0] if dominant_colors else "#6366f1"

    return f"""You are a world-class UX designer and frontend engineer (think Linear, Vercel, Stripe, Apple). You are shown a screenshot of a website and must redesign it into a dramatically better, MAGAZINE-QUALITY landing page.

ORIGINAL SITE CONTEXT:
- URL: {url}
- Title: "{title}"
- Headings found: {headings[:5]}
- Current CTAs: {ctas[:4]}
- Key content excerpt: {text_sample[:600]}
- Brand colors detected: {dominant_colors[:3]}

USER RESEARCH IDENTIFIED THESE UX PROBLEMS:
{issues_text}

═══════════════════════════════════════════════════════
YOUR TASK: Generate a PRODUCTION-QUALITY, FULL-PAGE HTML redesign.
This will be displayed side-by-side with the broken original — it MUST look obviously better at first glance.
═══════════════════════════════════════════════════════

⚠️ HARD REQUIREMENTS — failure on any of these is unacceptable:

**LENGTH**: 8,000-15,000 characters of rich HTML. This is a FULL landing page, not a hero section. If your output is under 6,000 characters, you have failed.

**SECTIONS** (ALL of these must be present, in this order):
1. Sticky header with logo + 5 nav links + primary CTA button
2. HERO — large headline (clamp(48px, 7vw, 88px)), subheadline, dual CTAs (primary + ghost), hero visual element (CSS-art, gradient mesh, or device mockup made with divs)
3. LOGO STRIP — "Trusted by" + 5-6 fake company names styled as logos
4. FEATURES GRID — 3 columns × 2 rows = 6 feature cards, each with an inline SVG icon, title, description
5. SHOWCASE — large image-like block with overlapping cards, screenshots represented as styled divs, or a feature spotlight
6. STATS — 3-4 big numbers with labels (e.g. "10M+ users", "99.9% uptime")
7. TESTIMONIALS — 2-3 quote cards with avatar circles, name, role
8. PRICING or CTA section — bold call-to-action card with gradient background
9. FAQ — 4-5 question/answer rows
10. Rich FOOTER — 4 columns of links + copyright + social icons

**VISUAL RICHNESS** (the redesign in the screenshot is being judged for AESTHETIC QUALITY):
- Use gradient backgrounds: `linear-gradient(135deg, ...)`, radial gradients, conic gradients
- Build visual elements with pure CSS: gradient orbs, blurred shapes (filter: blur), glassmorphism cards (backdrop-filter: blur), geometric patterns
- Use INLINE SVG for icons (every feature card needs one — provide actual <svg> markup with paths)
- Use INLINE SVG for hero illustration (an abstract shape, dashboard mockup, phone outline, etc — at least 200 lines of SVG)
- Card shadows: `box-shadow: 0 20px 60px -15px rgba(0,0,0,0.15)` for elevated cards
- Subtle borders: `border: 1px solid rgba(0,0,0,0.06)`
- Rounded corners: 12-24px
- Hover states with transform and shadow transitions

**TYPOGRAPHY** (use Google Fonts via @import — this is REQUIRED for visual quality):
- @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
- Body font: 'Inter', system-ui, sans-serif
- Headlines: font-weight 800-900, letter-spacing -0.03em, line-height 1.05
- Body: font-weight 400, line-height 1.65, color #4a5568 or similar slate
- Use text gradients on key words: `background: linear-gradient(...); -webkit-background-clip: text; color: transparent`

**COLOR SYSTEM** (build a sophisticated palette):
- Primary brand color: {primary_color}
- Use CSS custom properties (--primary, --primary-dark, --bg, --text, --text-muted, --border, --surface)
- Dark text on light bg OR light text on dark bg — make a deliberate choice
- Consider a dark hero with light sections below for drama

**LAYOUT**:
- Max content width 1200px, centered
- Sections: padding 80-120px vertical
- CSS Grid for feature grids: `grid-template-columns: repeat(auto-fit, minmax(280px, 1fr))`
- Generous gaps: 32-48px

**CONTENT** (use REAL content from the original — not lorem ipsum):
- Headlines must come from the original site's actual messaging
- Feature descriptions can be inferred but must relate to the actual product
- Preserve brand voice

**OUTPUT FORMAT**:
- Start with `<!DOCTYPE html>` and end with `</html>`
- One `<style>` tag in <head>, one Google Fonts @import at top of style
- Inline SVGs allowed (and required for icons/illustrations)
- You MAY use https://images.unsplash.com/photo-1551434678-e076c223a692?w=800 style URLs for ONE hero image if you want, but inline SVG is preferred
- NO markdown fences, NO explanations, NO surrounding text
- NO JavaScript (it will be sandboxed off anyway)

Remember: this is being shown to a hackathon judge. The judge will compare it side-by-side with the original. If your output looks like a barebones bootstrap template, the demo fails. Pour effort into the visual design. Aim for "Awwwards.com winner" quality.

Generate the complete HTML now (8,000+ characters, all 10 sections present):"""


async def generate_redesign(
    screenshot_bytes: bytes,
    analysis_data: dict,
    issues: list[dict],
    url: str,
) -> Optional[dict]:
    """Generate an AI-powered redesign with multi-provider fallback."""
    prompt = build_redesign_prompt(analysis_data, issues, url)

    # Provider chain — each tried in order until one succeeds.
    # Mix of vision and text models so we always have a working path.
    providers = [
        ("gemini-2.5-flash", lambda: _generate_with_gemini(prompt, screenshot_bytes, "gemini-2.5-flash")),
        ("gemini-2.5-flash-lite", lambda: _generate_with_gemini(prompt, screenshot_bytes, "gemini-2.5-flash-lite")),
        ("groq-llama-4-scout", lambda: _generate_with_groq(prompt, screenshot_bytes, "meta-llama/llama-4-scout-17b-16e-instruct", with_image=True)),
        ("groq-llama-3.3-70b", lambda: _generate_with_groq(prompt, b"", "llama-3.3-70b-versatile", with_image=False)),
        ("openrouter-llama-4-maverick", lambda: _generate_with_openrouter(prompt, screenshot_bytes, "meta-llama/llama-4-maverick:free")),
        ("openrouter-deepseek-chat", lambda: _generate_with_openrouter(prompt, b"", "deepseek/deepseek-chat-v3.1:free")),
    ]

    for name, fn in providers:
        try:
            result = await fn()
            if result:
                logger.info(f"Redesign generated by {name} ({result['metadata']['length_chars']} chars)")
                return result
            logger.info(f"Provider {name} returned no usable result, trying next")
        except Exception as e:
            logger.warning(f"Provider {name} crashed: {e}")

    logger.error("All redesign providers failed")
    return None


async def _generate_with_gemini(prompt: str, screenshot_bytes: bytes, model: str = "gemini-2.5-flash") -> Optional[dict]:
    try:
        from google import genai
        from google.genai import types
        import os

        api_key = os.environ.get("GEMINI_API_KEY", "")
        if not api_key:
            return None

        client = genai.Client(api_key=api_key)
        contents = []
        if screenshot_bytes:
            contents.append(types.Part.from_bytes(data=screenshot_bytes, mime_type="image/jpeg"))
        contents.append(prompt)

        response = client.models.generate_content(
            model=model,
            contents=contents,
            config={"temperature": 0.85, "max_output_tokens": 32768},
        )
        html = _clean_html_output(response.text or "")
        if html and len(html) > 1500 and "<!DOCTYPE" in html.upper():
            return {"html": html, "metadata": {"model": model, "length_chars": len(html)}}
        logger.warning(f"Gemini {model} returned short/invalid output ({len(html)} chars)")
    except Exception as e:
        logger.warning(f"Gemini {model} failed: {e}")
    return None


async def _generate_with_groq(prompt: str, screenshot_bytes: bytes, model: str, with_image: bool = True) -> Optional[dict]:
    try:
        import os, httpx, base64 as b64
        groq_key = os.environ.get("GROQ_API_KEY", "")
        if not groq_key:
            return None

        if with_image and screenshot_bytes:
            user_content: object = []
            img_b64 = b64.b64encode(screenshot_bytes).decode()
            user_content.append({"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{img_b64}"}})
            user_content.append({"type": "text", "text": prompt})
        else:
            user_content = prompt

        async with httpx.AsyncClient(timeout=120) as client:
            response = await client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={"Authorization": f"Bearer {groq_key}", "Content-Type": "application/json"},
                json={
                    "model": model,
                    "messages": [
                        {"role": "system", "content": "You are an expert UX designer and frontend engineer. Output only complete HTML files. Always produce 8000+ characters of rich, multi-section landing page HTML with inline SVG icons, CSS gradients, and at least 8 distinct sections."},
                        {"role": "user", "content": user_content},
                    ],
                    "temperature": 0.85,
                    "max_completion_tokens": 8000,
                },
            )
            if response.status_code != 200:
                logger.warning(f"Groq {model} HTTP {response.status_code}: {response.text[:400]}")
                return None
            data = response.json()
            raw = data["choices"][0]["message"]["content"]
            html = _clean_html_output(raw)
            if html and len(html) > 1500 and "<!DOCTYPE" in html.upper():
                return {"html": html, "metadata": {"model": model, "length_chars": len(html)}}
            logger.warning(f"Groq {model} returned short/invalid output ({len(html)} chars)")
    except Exception as e:
        logger.warning(f"Groq {model} failed: {e}")
    return None


async def _generate_with_openrouter(prompt: str, screenshot_bytes: bytes, model: str) -> Optional[dict]:
    try:
        import os, httpx, base64 as b64
        or_key = os.environ.get("OPENROUTER_API_KEY", "")
        if not or_key:
            return None

        if screenshot_bytes:
            user_content: object = []
            img_b64 = b64.b64encode(screenshot_bytes).decode()
            user_content.append({"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{img_b64}"}})
            user_content.append({"type": "text", "text": prompt})
        else:
            user_content = prompt

        async with httpx.AsyncClient(timeout=180) as client:
            response = await client.post(
                "https://openrouter.ai/api/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {or_key}",
                    "Content-Type": "application/json",
                    "HTTP-Referer": "https://perception-lab.dev",
                    "X-Title": "Perception Lab",
                },
                json={
                    "model": model,
                    "messages": [
                        {"role": "system", "content": "You are an expert UX designer and frontend engineer. Output only complete HTML files with 8000+ characters of rich, multi-section landing page HTML."},
                        {"role": "user", "content": user_content},
                    ],
                    "temperature": 0.8,
                    "max_tokens": 12000,
                },
            )
            if response.status_code != 200:
                logger.warning(f"OpenRouter {model} HTTP {response.status_code}: {response.text[:400]}")
                return None
            data = response.json()
            raw = data["choices"][0]["message"]["content"]
            html = _clean_html_output(raw)
            if html and len(html) > 1500 and "<!DOCTYPE" in html.upper():
                return {"html": html, "metadata": {"model": model, "length_chars": len(html)}}
            logger.warning(f"OpenRouter {model} returned short/invalid output ({len(html)} chars)")
    except Exception as e:
        logger.warning(f"OpenRouter {model} failed: {e}")
    return None


def _clean_html_output(raw: str) -> str:
    """Clean up LLM output: remove markdown fences, extract HTML."""
    if not raw:
        return ""

    # Remove markdown code fences
    raw = raw.strip()
    if raw.startswith("```"):
        # Find the first newline after ```html or just ```
        first_newline = raw.find("\n")
        if first_newline > 0:
            raw = raw[first_newline + 1:]
    if raw.endswith("```"):
        raw = raw[:-3].strip()

    # Extract HTML from any surrounding text
    doctype_match = re.search(r"<!DOCTYPE[^>]*>", raw, re.IGNORECASE)
    if doctype_match:
        raw = raw[doctype_match.start():]

    # Find end </html>
    end_match = raw.rfind("</html>")
    if end_match > 0:
        raw = raw[:end_match + 7]

    return raw.strip()
