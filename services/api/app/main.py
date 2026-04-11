"""
Perception Lab API — Main orchestration service.
Receives analysis requests, coordinates screenshot + ML + persona services,
aggregates results, and returns scored analysis.
"""

import asyncio
import base64
import io
import logging
import time
import uuid

import httpx
from PIL import Image
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.core.config import settings
from app.services.scoring import compute_scores, compute_info_scent, compute_readability, generate_dom_attention, compute_aoi_scores, compute_conversion_potential
from app.services.persona_engine import (
    get_all_personas, get_persona, build_persona_prompt,
    PERSONAS, PERSONAS_BY_ID, PersonaProfile,
)
from app.services.persona_factory import (
    generate_panel, generate_preset_panel, generate_persona,
    AUDIENCE_PRESETS,
)
from app.services.population_scorer import score_population, select_featured_personas
from app.services.url_validator import validate_url, URLValidationError

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title=settings.PROJECT_NAME, version=settings.VERSION)

# CORS — in production, only allow explicit origins (not wildcard)
_cors_origins = settings.CORS_ORIGINS
if settings.ENVIRONMENT == "development":
    # Dev mode: allow any origin for local testing
    _cors_allow = ["*"]
else:
    _cors_allow = _cors_origins

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_allow,
    allow_credentials=False,  # No cookies/auth — prevents credential-based CSRF
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Accept"],
    max_age=3600,
)

# Security headers middleware
@app.middleware("http")
async def security_headers(request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"
    if settings.ENVIRONMENT == "production":
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response


# Simple in-memory rate limiter (per-IP, per-minute)
_rate_limit_buckets: dict[str, list[float]] = {}


@app.middleware("http")
async def rate_limit(request, call_next):
    # Only rate-limit POST endpoints (the expensive ones)
    if request.method != "POST":
        return await call_next(request)

    # Skip health checks
    if request.url.path.startswith("/health"):
        return await call_next(request)

    client_ip = request.client.host if request.client else "unknown"
    now = time.time()
    minute_ago = now - 60
    bucket = _rate_limit_buckets.setdefault(client_ip, [])
    # Remove old entries
    _rate_limit_buckets[client_ip] = [t for t in bucket if t > minute_ago]

    if len(_rate_limit_buckets[client_ip]) >= settings.RATE_LIMIT_PER_MINUTE:
        from fastapi.responses import JSONResponse
        return JSONResponse(
            status_code=429,
            content={"detail": f"Rate limit exceeded ({settings.RATE_LIMIT_PER_MINUTE} requests/minute). Please wait."},
        )

    _rate_limit_buckets[client_ip].append(now)
    return await call_next(request)


http_client = httpx.AsyncClient(timeout=120.0)


def compress_screenshot(b64_png: str, max_width: int = 1440, quality: int = 45) -> str:
    """Compress a base64 PNG screenshot to JPEG, resize if needed."""
    try:
        img_bytes = base64.b64decode(b64_png)
        img = Image.open(io.BytesIO(img_bytes))
        # Resize if wider than max_width (retina screenshots are 2x)
        if img.width > max_width:
            ratio = max_width / img.width
            new_h = int(img.height * ratio)
            img = img.resize((max_width, new_h), Image.BILINEAR)  # BILINEAR is much faster than LANCZOS
        # Convert to JPEG
        buf = io.BytesIO()
        img.convert("RGB").save(buf, format="JPEG", quality=quality)
        return base64.b64encode(buf.getvalue()).decode()
    except Exception as e:
        logger.warning(f"Screenshot compression failed: {e}")
        return b64_png[:2000000]


# --- Request/Response Models ---

class AnalyzeRequest(BaseModel):
    url: str
    persona_ids: list[str] | None = None  # Use fixed personas by ID
    panel_preset: str | None = None  # Use a preset panel ("gen-z", "seniors", etc.)
    panel_config: dict | None = None  # Custom panel: {"count": 10, "age_min": 50, "age_max": 60}
    population_size: int = 200  # Number of Tier 2 personas to simulate (50-500)
    viewport: str = "desktop"


class AnalyzeResponse(BaseModel):
    analysis_id: str
    url: str
    scores: dict
    screenshot: str | None  # Full-page screenshot base64
    saliency: dict | None
    aesthetics: dict | None
    design_metrics: dict | None
    accessibility: dict | None
    performance: dict | None
    dom_summary: dict | None
    readability: dict | None
    info_scent: dict | None
    cognitive_load: dict | None
    population_results: dict | None  # Tier 2: aggregate stats, breakdowns, divergence
    featured_personas: list[dict]  # Tier 1: full LLM simulations for selected personas
    persona_simulations: list[dict]  # Backward compat (same as featured_personas)
    qualitative_analysis: dict | None  # Cross-persona themes, quotes, consensus
    aoi_scores: list[dict] | None  # Areas of Interest attention percentages
    conversion_potential: dict | None  # Estimated conversion rate + tier
    fix_suggestions: list[dict]
    metadata: dict


class CompareRequest(BaseModel):
    url_a: str
    url_b: str
    persona_ids: list[str] | None = None


class GeneratePanelRequest(BaseModel):
    count: int = 10
    age_min: int = 18
    age_max: int = 80
    gender: str | None = None
    tech_literacy: str | None = None
    goal: str | None = None
    preset: str | None = None


# --- Helper Functions ---

async def capture_screenshot(url: str, mobile: bool = False) -> dict:
    """Call screenshot service to capture website data."""
    payload = {
        "url": url,
        "viewportWidth": 375 if mobile else 1440,
        "viewportHeight": 812 if mobile else 900,
        "mobile": mobile,
    }
    resp = await http_client.post(f"{settings.SCREENSHOT_SERVICE_URL}/capture", json=payload)
    if resp.status_code != 200:
        raise HTTPException(status_code=502, detail=f"Screenshot service error: {resp.text}")
    return resp.json()


async def run_ml_analysis(screenshot_base64: str) -> dict:
    """Call ML service to run saliency + aesthetics + design metrics.
    Gracefully returns empty dict if ML service is offline."""
    try:
        resp = await http_client.post(
            f"{settings.ML_SERVICE_URL}/analyze",
            json={"image_base64": screenshot_base64},
        )
        if resp.status_code != 200:
            logger.warning(f"ML service returned {resp.status_code}")
            return {}
        return resp.json()
    except Exception as e:
        logger.warning(f"ML service unavailable (will skip saliency/aesthetics): {e}")
        return {}


async def run_persona_simulation(persona_id: str, analysis_data: dict) -> dict:
    """Run persona simulation using best available LLM, with template fallback."""
    from app.services.llm_provider import generate_persona_response, generate_template_response

    persona = PERSONAS_BY_ID.get(persona_id)
    if not persona:
        return {"error": f"Unknown persona: {persona_id}"}

    prompt = build_persona_prompt(persona, analysis_data)

    # Try LLM first
    try:
        result = await generate_persona_response(prompt)
        if result:
            result["persona_id"] = persona_id
            result["persona_name"] = persona.name
            result["generation_method"] = "llm"
            return result
    except Exception as e:
        logger.warning(f"LLM failed for {persona_id}: {e}")

    # Fallback to template-based (pure ML/rule-based, no LLM)
    logger.info(f"Using template fallback for {persona_id}")
    persona_data = {
        "name": persona.name, "age": persona.age, "occupation": persona.occupation,
        "tech_literacy": persona.tech_literacy, "max_reading_grade": persona.max_reading_grade,
        "ocean_scores": {"openness": persona.openness, "conscientiousness": persona.conscientiousness,
                         "extraversion": persona.extraversion, "agreeableness": persona.agreeableness,
                         "neuroticism": persona.neuroticism},
        "behavioral_modifiers": {"reading_pattern": persona.reading_pattern, "click_behavior": persona.click_behavior,
                                  "trust_threshold": persona.trust_threshold},
    }
    result = generate_template_response(persona_data, analysis_data)
    result["persona_id"] = persona_id
    result["persona_name"] = persona.name
    return result


async def run_dynamic_persona_simulation(persona_data: dict, analysis_data: dict) -> dict:
    """Run persona simulation for a dynamically generated persona.
    Tries LLM providers in order, falls back to template-based."""
    from app.services.llm_provider import generate_persona_response, generate_template_response

    ocean = persona_data.get("ocean_scores", {})
    behavior = persona_data.get("behavioral_modifiers", {})
    dom = analysis_data.get("dom_data") or {}
    aesthetics = analysis_data.get("aesthetics") or {}
    accessibility = analysis_data.get("accessibility") or {}
    readability = analysis_data.get("readability") or {}
    info_scent = analysis_data.get("info_scent") or {}
    cognitive_load = analysis_data.get("cognitive_load") or {}
    trust = dom.get("trustSignals") or {}
    performance = analysis_data.get("performance") or {}

    trust_list = [k.replace("has", "") for k, v in trust.items() if v]
    trust_str = ", ".join(trust_list) if trust_list else "none found"
    best_scent = info_scent.get("best_score", 0)
    best_scent_str = f"{best_scent:.2f}" if isinstance(best_scent, (int, float)) else str(best_scent)

    prompt = f"""You are simulating {persona_data['name']}, a {persona_data['age']}-year-old {persona_data.get('gender','person')} {persona_data['occupation']} with {persona_data['tech_literacy']} tech literacy.

PERSONALITY (from real Big Five norms): O={ocean.get('openness',0.5):.2f} C={ocean.get('conscientiousness',0.5):.2f} E={ocean.get('extraversion',0.5):.2f} A={ocean.get('agreeableness',0.5):.2f} N={ocean.get('neuroticism',0.5):.2f}
BEHAVIOR: reads={behavior.get('reading_pattern','f-pattern')}, clicks={behavior.get('click_behavior','cautious')}, trust={behavior.get('trust_threshold','moderate')}
GOAL: "{persona_data.get('goal','find key information')}"
SITE: aesthetics={aesthetics.get('aesthetic_score','?')}/10, cog_load={cognitive_load.get('cognitive_load_score','?')}, nav={dom.get('navItemCount','?')}, readability=grade {readability.get('flesch_kincaid_grade','?')}, a11y={accessibility.get('violationCount',0)} issues, FCP={performance.get('fcp','?')}ms, trust={trust_str}, scent={best_scent_str}

Reply as JSON: {{"first_impression":"...","reading_behavior":"...","navigation_attempt":"...","pain_points":["..."],"trust_assessment":"...","cta_interaction":"...","satisfaction_score":7,"satisfaction_reasoning":"...","key_recommendation":"..."}}"""

    meta = {
        "persona_id": persona_data["id"],
        "persona_name": persona_data["name"],
        "persona_age": persona_data.get("age"),
        "persona_gender": persona_data.get("gender", ""),
        "persona_occupation": persona_data.get("occupation", ""),
        "persona_tech": persona_data.get("tech_literacy", ""),
        "ocean_scores": ocean,
    }

    # Try LLM
    try:
        result = await generate_persona_response(prompt)
        if result:
            return {**result, **meta, "generation_method": "llm"}
    except Exception as e:
        logger.warning(f"LLM failed for dynamic persona {persona_data.get('name')}: {e}")

    # Template fallback
    result = generate_template_response(persona_data, analysis_data)
    return {**result, **meta}


def generate_fix_suggestions(analysis_data: dict) -> list[dict]:
    """Generate prioritized fix suggestions from analysis data."""
    fixes = []

    # --- Accessibility fixes (HIGH priority) ---
    a11y = analysis_data.get("accessibility")
    if a11y and a11y.get("violations"):
        for v in a11y["violations"][:5]:  # Top 5 violations
            fixes.append({
                "category": "accessibility",
                "priority": "high" if v.get("impact") in ("critical", "serious") else "medium",
                "issue": v.get("help", v.get("description", "")),
                "impact": f"{v.get('impact', 'unknown')} severity — affects users with disabilities",
                "fix": v.get("nodes", [{}])[0].get("failureSummary", "See axe-core docs"),
                "help_url": v.get("helpUrl", ""),
                "affected_personas": ["accessibility-user", "senior-deliberator"],
            })

    # --- Contrast fixes ---
    dom = analysis_data.get("dom_data", {})
    for elem in dom.get("contrastData", [])[:5]:
        # Simple contrast check (would need proper WCAG calculation)
        if elem.get("fontSize", 16) < 14:
            fixes.append({
                "category": "usability",
                "priority": "medium",
                "issue": f"Text '{elem.get('text', '')[:30]}...' has font size {elem.get('fontSize')}px (recommended: ≥16px)",
                "impact": "Small text is hard to read for seniors and mobile users",
                "fix": f"font-size: 16px; line-height: 1.5;",
                "affected_personas": ["senior-deliberator", "anxious-newcomer"],
            })

    # --- Performance fixes ---
    perf = analysis_data.get("performance", {})
    fcp = perf.get("fcp")
    if fcp and fcp > 3000:
        fixes.append({
            "category": "performance",
            "priority": "high",
            "issue": f"First Contentful Paint is {fcp}ms (should be <1800ms)",
            "impact": "53% of mobile visitors leave if page takes >3s to load",
            "fix": "Optimize images (WebP), reduce JavaScript bundle, enable caching",
            "affected_personas": ["efficiency-seeker", "anxious-newcomer"],
        })

    # --- Trust signal fixes ---
    trust = dom.get("trustSignals", {})
    if not trust.get("hasTestimonials") and not trust.get("hasSocialProof"):
        fixes.append({
            "category": "conversion",
            "priority": "medium",
            "issue": "No testimonials or social proof found on the page",
            "impact": "Skeptical users need validation from other customers before converting",
            "fix": "Add 2-3 customer testimonials with names and photos above the fold",
            "affected_personas": ["cautious-skeptic", "social-validator"],
        })

    if not trust.get("hasPrivacyPolicy"):
        fixes.append({
            "category": "conversion",
            "priority": "medium",
            "issue": "No privacy policy link found",
            "impact": "Reduces trust, especially for users sharing personal data",
            "fix": "Add a privacy policy link in the footer",
            "affected_personas": ["cautious-skeptic"],
        })

    # --- Navigation fixes ---
    nav_count = dom.get("navItemCount", 0)
    if nav_count > 8:
        fixes.append({
            "category": "usability",
            "priority": "medium",
            "issue": f"Navigation has {nav_count} items (recommended: 5-7)",
            "impact": f"Hick's Law: decision time increases with choices. Cognitive load is high.",
            "fix": "Group secondary items into dropdowns. Keep primary nav to 5-7 items.",
            "affected_personas": ["anxious-newcomer", "senior-deliberator"],
        })

    # --- Info scent fixes ---
    scent = analysis_data.get("info_scent", {})
    if scent.get("low_scent_warning"):
        fixes.append({
            "category": "conversion",
            "priority": "high",
            "issue": "Low information scent — users may not find what they're looking for",
            "impact": "When no link clearly matches user intent, they leave the site",
            "fix": "Ensure navigation labels clearly describe page content. Use common terms.",
            "affected_personas": ["methodical-analyst", "efficiency-seeker"],
        })

    # Sort by priority
    priority_order = {"high": 0, "medium": 1, "low": 2}
    fixes.sort(key=lambda x: priority_order.get(x["priority"], 99))

    return fixes


async def generate_fix_variants(fix_suggestions: list[dict], dom_data: dict) -> list[dict]:
    """Generate alternative content variants for top fix suggestions.
    Transforms diagnosis into diagnosis + treatment."""
    from app.services.llm_provider import generate_persona_response

    enhanced_fixes = list(fix_suggestions)
    headings = [h.get("text", "")[:60] for h in dom_data.get("headings", [])[:3]]
    ctas = [c.get("text", "")[:30] for c in dom_data.get("ctas", [])[:3]]

    # Generate variants for top 3 high-priority issues
    variant_candidates = [f for f in enhanced_fixes if f.get("priority") == "high"][:2]

    for fix in variant_candidates:
        try:
            prompt = f"""Given this UX issue: "{fix['issue']}"
On a page with headings: {headings} and CTAs: {ctas}

Generate 3 specific alternative improvements. Reply as JSON:
{{"variants": [
  {{"label": "Alternative A", "description": "What to change", "expected_improvement": "Why this helps"}},
  {{"label": "Alternative B", "description": "...", "expected_improvement": "..."}},
  {{"label": "Alternative C", "description": "...", "expected_improvement": "..."}}
]}}"""
            result = await generate_persona_response(prompt)
            if result and result.get("variants"):
                fix["variants"] = result["variants"]
        except Exception:
            continue

    return enhanced_fixes


# --- Supabase Persistence ---

async def _save_analysis(analysis_id, url, scores, accessibility, performance,
                         readability, info_scent, cognitive_load, dom_data,
                         fix_suggestions, persona_simulations, elapsed, viewport, pop_size):
    """Save analysis results to Supabase. Non-blocking, failure is non-critical."""
    if not settings.SUPABASE_URL or not settings.SUPABASE_KEY:
        return
    try:
        from supabase import create_client
        supabase = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)
        overall = scores.get("overall", {})
        supabase.table("analyses").insert({
            "id": analysis_id,
            "url": url,
            "status": "completed",
            "overall_score": overall.get("score"),
            "overall_grade": overall.get("grade"),
            "scores": scores,
            "accessibility": accessibility,
            "performance": performance,
            "readability": readability,
            "cognitive_load": cognitive_load,
            "dom_summary": {
                "title": dom_data.get("title", ""),
                "elementCount": dom_data.get("elementCount", 0),
                "navItemCount": dom_data.get("navItemCount", 0),
                "ctaCount": len(dom_data.get("ctas", [])),
                "trustSignals": dom_data.get("trustSignals", {}),
            },
            "fix_suggestions": fix_suggestions,
            "persona_simulations": [
                {k: v for k, v in p.items() if k != "scanpath"}
                for p in (persona_simulations or [])
            ],
            "viewport": viewport,
            "elapsed_seconds": elapsed,
        }).execute()
        logger.info(f"Analysis {analysis_id} saved to Supabase")
    except Exception as e:
        logger.warning(f"Supabase insert failed: {e}")


# --- API Endpoints ---

@app.post("/api/analyze", response_model=AnalyzeResponse)
async def analyze_website(req: AnalyzeRequest):
    """Full analysis pipeline: screenshot → ML → scoring → personas → fixes."""
    start_time = time.time()
    analysis_id = str(uuid.uuid4())

    # Security: validate URL to prevent SSRF
    try:
        validated_url = validate_url(req.url, allow_local=settings.ALLOW_LOCAL_URLS)
    except URLValidationError as e:
        raise HTTPException(status_code=400, detail=f"Invalid URL: {e}")

    # Security: clamp population size
    if req.population_size > settings.MAX_ANALYSIS_POPULATION:
        raise HTTPException(status_code=400, detail=f"population_size must be ≤ {settings.MAX_ANALYSIS_POPULATION}")

    logger.info(f"[{analysis_id}] Starting analysis for {validated_url}")

    # Phase 1: Capture screenshot + DOM data
    logger.info(f"[{analysis_id}] Phase 1: Capturing screenshot...")
    capture_data = await capture_screenshot(validated_url, mobile=(req.viewport == "mobile"))

    screenshot_b64 = capture_data.get("screenshot", "")
    viewport_screenshot_b64 = capture_data.get("viewportScreenshot", "")
    dom_data = capture_data.get("domData", {})
    performance = capture_data.get("performance", {})
    accessibility = capture_data.get("accessibility", {})

    # Phase 2: Run ML analysis + compute derived metrics (parallel)
    logger.info(f"[{analysis_id}] Phase 2: Running ML + derived analysis...")

    ml_task = run_ml_analysis(screenshot_b64)

    # Compute readability
    text_content = dom_data.get("textContent", "")
    readability = compute_readability(text_content) if text_content else {}

    # Compute info scent for each persona
    links = dom_data.get("links", [])
    default_goal = "find key information and take action"
    info_scent = compute_info_scent(default_goal, links)

    # Wait for ML results
    ml_results = await ml_task

    # Fallback: generate attention data from DOM if ML service is offline
    if not ml_results.get("saliency"):
        logger.info(f"[{analysis_id}] ML saliency unavailable — generating from DOM heuristics")
        ml_results["saliency"] = generate_dom_attention(dom_data)

    # Phase 3: Assemble analysis data + compute scores
    analysis_data = {
        "saliency": ml_results.get("saliency"),
        "aesthetics": ml_results.get("aesthetics"),
        "design_metrics": ml_results.get("design_metrics"),
        "dom_data": dom_data,
        "accessibility": accessibility,
        "performance": performance,
        "readability": readability,
        "info_scent": info_scent,
    }

    from app.services.scoring import compute_cognitive_load
    cognitive_load = compute_cognitive_load(dom_data)
    analysis_data["cognitive_load"] = cognitive_load

    scores = compute_scores(analysis_data)

    # Compute AOI scores (Areas of Interest)
    aoi_scores = compute_aoi_scores(ml_results.get("saliency") or {}, dom_data)

    # Compute Conversion Potential Score
    conversion_potential = compute_conversion_potential(analysis_data)

    # Phase 4: Population simulation (Tier 2 — deterministic, no LLM)
    pop_size = max(50, min(500, req.population_size))
    logger.info(f"[{analysis_id}] Phase 4: Generating {pop_size} population personas...")

    # Build population panel from: preset > custom config > default diverse
    if req.panel_preset:
        population_panel = generate_preset_panel(req.panel_preset, population_size=pop_size)
    elif req.panel_config:
        config = {k: v for k, v in req.panel_config.items() if k in ["age_min", "age_max", "gender", "tech_literacy", "goal"]}
        config["count"] = pop_size
        population_panel = generate_panel(**config)
    else:
        population_panel = generate_panel(count=pop_size)

    # Score entire population (zero LLM calls, ~1-2 seconds)
    population_results = score_population(population_panel, analysis_data)

    # Phase 5: Featured persona deep-dive (Tier 1 — enhanced LLM simulation with emotional journey + critic)
    logger.info(f"[{analysis_id}] Phase 5: Running enhanced persona simulations...")
    # Number of featured personas to deeply simulate (with vision + emotional journey)
    # Capped at 20 to balance quality with API rate limits
    featured_count = min(20, max(10, pop_size // 20))
    featured_selection = select_featured_personas(population_results["individual_scores"], count=featured_count)

    # Find the original persona dicts for featured selection
    persona_by_id = {p["id"]: p for p in population_panel}

    from app.services.enhanced_persona import run_enhanced_simulation, generate_cross_persona_analysis

    # Compress screenshot for vision-based persona evaluation
    screenshot_for_vision = None
    if screenshot_b64:
        try:
            screenshot_for_vision = base64.b64decode(
                compress_screenshot(screenshot_b64, max_width=1280, quality=50)
            )
            logger.info(f"[{analysis_id}] Screenshot prepared for vision: {len(screenshot_for_vision)} bytes")
        except Exception as e:
            logger.warning(f"Screenshot compression for vision failed: {e}")

    featured_tasks = []
    for fs in featured_selection:
        original = persona_by_id.get(fs["persona_id"])
        if original:
            featured_tasks.append(run_enhanced_simulation(original, analysis_data, screenshot_bytes=screenshot_for_vision))

    featured_results = await asyncio.gather(*featured_tasks, return_exceptions=True)
    featured_personas = [
        r if isinstance(r, dict) else {"error": str(r)}
        for r in featured_results
    ]

    # Phase 5b: Cross-persona thematic analysis
    qualitative_analysis = generate_cross_persona_analysis(featured_personas)

    # Phase 6: Generate fix suggestions + variants
    fix_suggestions = generate_fix_suggestions(analysis_data)
    try:
        fix_suggestions = await generate_fix_variants(fix_suggestions, dom_data)
    except Exception as e:
        logger.warning(f"Fix variant generation failed (non-critical): {e}")

    # Phase 7: Generate scanpaths for featured personas only
    from app.services.scanpath_generator import generate_scanpath
    saliency_regions = (ml_results.get("saliency") or {}).get("attention_regions", [])
    for sim in featured_personas:
        if sim.get("error"):
            continue
        try:
            # Use actual persona data from the population panel (not LLM output)
            original_persona = persona_by_id.get(sim.get("persona_id"), {})
            orig_behavior = original_persona.get("behavioral_modifiers", {})
            persona_data = {
                "id": sim.get("persona_id", ""),
                "behavioral_modifiers": {
                    "reading_pattern": orig_behavior.get("reading_pattern", "f-pattern"),
                    "exploration_noise": orig_behavior.get("exploration_noise", 0.2),
                },
                "ocean_scores": sim.get("ocean_scores", {}),
                "tech_literacy": sim.get("persona_tech", original_persona.get("tech_literacy", "moderate")),
                "age": sim.get("persona_age", original_persona.get("age", 35)),
            }
            sim["scanpath"] = generate_scanpath(
                saliency_regions=saliency_regions,
                dom_data=dom_data,
                persona=persona_data,
            )
        except Exception as e:
            logger.warning(f"Scanpath generation failed: {e}")

    elapsed = round(time.time() - start_time, 2)
    logger.info(f"[{analysis_id}] Analysis complete in {elapsed}s — {pop_size} personas scored, {len(featured_personas)} featured")

    # Save to Supabase (async, non-blocking — don't fail the response if DB is down)
    try:
        await _save_analysis(analysis_id, validated_url, scores, accessibility, performance,
                             readability, info_scent, cognitive_load, dom_data,
                             fix_suggestions, featured_personas, elapsed, req.viewport, pop_size)
    except Exception as e:
        logger.warning(f"Supabase save failed (non-critical): {e}")

    return AnalyzeResponse(
        analysis_id=analysis_id,
        url=validated_url,
        scores=scores,
        screenshot=compress_screenshot(screenshot_b64) if screenshot_b64 else None,
        saliency=ml_results.get("saliency"),
        aesthetics=ml_results.get("aesthetics"),
        design_metrics=ml_results.get("design_metrics"),
        accessibility=accessibility,
        performance=performance,
        dom_summary={
            "title": dom_data.get("title", ""),
            "elementCount": dom_data.get("elementCount", 0),
            "navItemCount": dom_data.get("navItemCount", 0),
            "imageCount": dom_data.get("imageCount", 0),
            "formCount": dom_data.get("formCount", 0),
            "headingCount": len(dom_data.get("headings", [])),
            "ctaCount": len(dom_data.get("ctas", [])),
            "trustSignals": dom_data.get("trustSignals", {}),
        },
        readability=readability,
        info_scent=info_scent,
        cognitive_load=cognitive_load,
        population_results=population_results,
        featured_personas=featured_personas,
        persona_simulations=featured_personas,  # Backward compat
        qualitative_analysis=qualitative_analysis,
        aoi_scores=aoi_scores,
        conversion_potential=conversion_potential,
        fix_suggestions=fix_suggestions,
        metadata={
            "analysis_id": analysis_id,
            "elapsed_seconds": elapsed,
            "viewport": req.viewport,
            "population_size": pop_size,
            "featured_count": len(featured_personas),
            "persona_count": pop_size,
        },
    )


@app.get("/api/personas")
async def list_personas():
    """List all available persona profiles."""
    return {"personas": get_all_personas()}


@app.get("/api/personas/presets")
async def list_presets():
    """List available audience presets."""
    return {
        "presets": {
            name: {**params, "description": name.replace("-", " ").title()}
            for name, params in AUDIENCE_PRESETS.items()
        }
    }


@app.post("/api/personas/generate")
async def generate_persona_panel(req: GeneratePanelRequest):
    """Generate a custom panel of personas from real demographic distributions."""
    if req.preset:
        panel = generate_preset_panel(req.preset, population_size=req.count)
    else:
        panel = generate_panel(
            count=min(req.count, 500),
            age_min=req.age_min,
            age_max=req.age_max,
            gender=req.gender,
            tech_literacy=req.tech_literacy,
            goal=req.goal,
        )
    return {
        "panel": panel,
        "count": len(panel),
        "data_source": "OCEAN from published Big Five age/gender norms. Tech literacy from Pew 2024-2025.",
    }


@app.get("/api/personas/{persona_id}")
async def get_persona_detail(persona_id: str):
    """Get a specific persona's full profile."""
    persona = get_persona(persona_id)
    if not persona:
        raise HTTPException(status_code=404, detail="Persona not found")
    return persona


@app.post("/api/compare")
async def compare_designs(req: CompareRequest):
    """A/B comparison using SimAB counterbalanced protocol."""
    analysis_id = str(uuid.uuid4())
    persona_ids = req.persona_ids or [p.id for p in PERSONAS[:6]]

    # Security: validate both URLs
    try:
        url_a = validate_url(req.url_a, allow_local=settings.ALLOW_LOCAL_URLS)
        url_b = validate_url(req.url_b, allow_local=settings.ALLOW_LOCAL_URLS)
    except URLValidationError as e:
        raise HTTPException(status_code=400, detail=f"Invalid URL: {e}")

    # Analyze both URLs in parallel
    cap_a, cap_b = await asyncio.gather(
        capture_screenshot(url_a),
        capture_screenshot(url_b),
    )

    # Run ML on both in parallel
    ml_a, ml_b = await asyncio.gather(
        run_ml_analysis(cap_a.get("screenshot", "")),
        run_ml_analysis(cap_b.get("screenshot", "")),
    )

    # Build analysis data for both
    data_a = {"saliency": ml_a.get("saliency"), "aesthetics": ml_a.get("aesthetics"),
              "design_metrics": ml_a.get("design_metrics"), "dom_data": cap_a.get("domData", {}),
              "accessibility": cap_a.get("accessibility"), "performance": cap_a.get("performance")}
    data_b = {"saliency": ml_b.get("saliency"), "aesthetics": ml_b.get("aesthetics"),
              "design_metrics": ml_b.get("design_metrics"), "dom_data": cap_b.get("domData", {}),
              "accessibility": cap_b.get("accessibility"), "performance": cap_b.get("performance")}

    scores_a = compute_scores(data_a)
    scores_b = compute_scores(data_b)

    # Counterbalanced persona voting (SimAB protocol)
    votes = {"A": 0, "B": 0, "None": 0}
    vote_details = []

    for i, pid in enumerate(persona_ids):
        persona = PERSONAS_BY_ID.get(pid)
        if not persona:
            continue

        # Counterbalance: alternate presentation order
        if i % 2 == 0:
            first_data, second_data = data_a, data_b
            first_label, second_label = "Design 1", "Design 2"
            order = "AB"
        else:
            first_data, second_data = data_b, data_a
            first_label, second_label = "Design 1", "Design 2"
            order = "BA"

        # Ask persona to compare (via LLM fallback chain)
        try:
            from app.services.llm_provider import generate_persona_response

            first_score = compute_scores(first_data)['overall']['score']
            second_score = compute_scores(second_data)['overall']['score']

            prompt = f"""You are {persona.name}, a {persona.age}-year-old {persona.occupation}.
Your goal: {persona.goal}

Compare these two website designs:

{first_label} scores: Overall {first_score}/100
{second_label} scores: Overall {second_score}/100

Which design better serves your goal? Reply as JSON:
{{"choice": "Design 1" or "Design 2" or "None", "reasoning": "brief explanation"}}"""

            result = await generate_persona_response(prompt)
            if not result:
                # Template fallback for comparison
                result = {"choice": "Design 1" if first_score > second_score else "Design 2",
                          "reasoning": f"Based on overall score ({first_score} vs {second_score})"}

            # Map back to A/B
            choice = result.get("choice", "None")
            if order == "BA":
                if choice == "Design 1": choice = "B"
                elif choice == "Design 2": choice = "A"
            else:
                if choice == "Design 1": choice = "A"
                elif choice == "Design 2": choice = "B"

            votes[choice] = votes.get(choice, 0) + 1
            vote_details.append({
                "persona": persona.name,
                "vote": choice,
                "reasoning": result.get("reasoning", ""),
            })
        except Exception as e:
            logger.error(f"Comparison error for {pid}: {e}")

    total_votes = votes["A"] + votes["B"]
    winner = "A" if votes["A"] > votes["B"] else "B" if votes["B"] > votes["A"] else "Tie"

    return {
        "comparison_id": analysis_id,
        "url_a": url_a,
        "url_b": url_b,
        "scores_a": scores_a,
        "scores_b": scores_b,
        "votes": votes,
        "winner": winner,
        "confidence": round(max(votes["A"], votes["B"]) / max(total_votes, 1), 2),
        "vote_details": vote_details,
    }


@app.get("/api/analyses")
async def list_analyses(limit: int = 20):
    """List recent analyses from Supabase."""
    if not settings.SUPABASE_URL or not settings.SUPABASE_KEY:
        return {"analyses": [], "note": "Database not configured"}
    try:
        from supabase import create_client
        supabase = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)
        result = supabase.table("analyses").select(
            "id, url, overall_score, overall_grade, elapsed_seconds, viewport, created_at"
        ).order("created_at", desc=True).limit(limit).execute()
        return {"analyses": result.data}
    except Exception as e:
        return {"analyses": [], "error": str(e)}


@app.get("/api/analyses/{analysis_id}")
async def get_analysis(analysis_id: str):
    """Retrieve a specific analysis from Supabase."""
    if not settings.SUPABASE_URL or not settings.SUPABASE_KEY:
        raise HTTPException(status_code=503, detail="Database not configured")
    try:
        from supabase import create_client
        supabase = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)
        result = supabase.table("analyses").select("*").eq("id", analysis_id).execute()
        if not result.data:
            raise HTTPException(status_code=404, detail="Analysis not found")
        return result.data[0]
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/analyze-site")
async def analyze_full_site(req: dict):
    """Multi-page site analysis — crawl internal links and analyze user flow.

    Given a starting URL, discovers 3-6 key pages (home, about, pricing, signup, etc.)
    and analyzes each one. Returns aggregated results + weakest-page-in-funnel insight.
    """
    start_url = req.get("url")
    if not start_url or not isinstance(start_url, str):
        raise HTTPException(status_code=400, detail="url is required (string)")
    if len(start_url) > settings.MAX_URL_LENGTH:
        raise HTTPException(status_code=400, detail=f"url too long (max {settings.MAX_URL_LENGTH})")

    # Security: validate URL to prevent SSRF
    try:
        start_url = validate_url(start_url, allow_local=settings.ALLOW_LOCAL_URLS)
    except URLValidationError as e:
        raise HTTPException(status_code=400, detail=f"Invalid URL: {e}")

    try:
        max_pages = min(int(req.get("max_pages", 5)), 8)
    except (TypeError, ValueError):
        raise HTTPException(status_code=400, detail="max_pages must be an integer")

    try:
        # Step 1: Capture the homepage to discover internal links
        logger.info(f"[multi-page] Starting crawl from {start_url}")
        home_capture = await capture_screenshot(start_url, mobile=False)
        home_dom = home_capture.get("domData", {})
        home_links = home_dom.get("links", [])

        # Extract internal links
        from urllib.parse import urlparse, urljoin
        parsed_start = urlparse(start_url)
        base_domain = parsed_start.netloc

        # Priority keywords for key pages
        priority_keywords = [
            ("pricing", ["pricing", "plans", "cost"]),
            ("signup", ["sign up", "signup", "register", "get started", "try free", "start trial"]),
            ("about", ["about", "company", "team"]),
            ("features", ["features", "product", "solutions", "how it works"]),
            ("contact", ["contact", "support", "help"]),
        ]

        discovered_urls = {start_url: "home"}
        for link in home_links:
            href = link.get("href", "")
            text = (link.get("text", "") or "").lower().strip()
            if not href:
                continue
            full_url = urljoin(start_url, href)
            parsed = urlparse(full_url)
            if parsed.netloc != base_domain or parsed.scheme not in ("http", "https"):
                continue
            # Normalize (remove fragments)
            full_url = full_url.split("#")[0].rstrip("/")
            if full_url in discovered_urls or not full_url:
                continue
            # Match against priority keywords
            for page_type, keywords in priority_keywords:
                if page_type in [v for v in discovered_urls.values()]:
                    continue  # Already have this type
                if any(k in text for k in keywords) or any(k in full_url.lower() for k in keywords):
                    discovered_urls[full_url] = page_type
                    break
            if len(discovered_urls) >= max_pages:
                break

        logger.info(f"[multi-page] Discovered {len(discovered_urls)} pages: {list(discovered_urls.items())}")

        # Step 2: Analyze each page (light analysis — no 200 personas per page)
        page_analyses = []
        for url, page_type in discovered_urls.items():
            try:
                if url == start_url:
                    capture = home_capture
                else:
                    capture = await capture_screenshot(url, mobile=False)
                ss_b64 = capture.get("screenshot", "")
                dom = capture.get("domData", {})
                perf = capture.get("performance", {})
                a11y = capture.get("accessibility", {})
                ml = await run_ml_analysis(ss_b64)
                if not ml.get("saliency"):
                    ml["saliency"] = generate_dom_attention(dom)

                text = dom.get("textContent", "")
                rd = compute_readability(text) if text else {}
                scent = compute_info_scent("find key information", dom.get("links", []))
                from app.services.scoring import compute_cognitive_load
                cl = compute_cognitive_load(dom)

                data = {
                    "saliency": ml.get("saliency"),
                    "aesthetics": ml.get("aesthetics"),
                    "design_metrics": ml.get("design_metrics"),
                    "dom_data": dom,
                    "accessibility": a11y,
                    "performance": perf,
                    "readability": rd,
                    "info_scent": scent,
                    "cognitive_load": cl,
                }
                sc = compute_scores(data)
                page_analyses.append({
                    "url": url,
                    "page_type": page_type,
                    "overall_score": sc.get("overall", {}).get("score"),
                    "overall_grade": sc.get("overall", {}).get("grade"),
                    "dimensions": {k: v.get("score") for k, v in sc.get("dimensions", {}).items()},
                    "fcp": perf.get("fcp"),
                    "a11y_violations": a11y.get("violationCount", 0),
                    "title": dom.get("title", ""),
                    "screenshot": compress_screenshot(ss_b64, max_width=800, quality=40) if ss_b64 else None,
                })
            except Exception as e:
                logger.warning(f"[multi-page] Failed to analyze {url}: {e}")
                page_analyses.append({"url": url, "page_type": page_type, "error": str(e)})

        # Step 3: Identify weakest page in funnel
        valid = [p for p in page_analyses if p.get("overall_score") is not None]
        weakest = min(valid, key=lambda p: p["overall_score"]) if valid else None
        strongest = max(valid, key=lambda p: p["overall_score"]) if valid else None
        avg_score = sum(p["overall_score"] for p in valid) / max(len(valid), 1)

        # Step 4: Aggregate insights
        funnel_insight = None
        if weakest and strongest and weakest != strongest:
            gap = strongest["overall_score"] - weakest["overall_score"]
            if gap > 15:
                funnel_insight = (
                    f"Your weakest page is {weakest['page_type']} ({weakest['overall_score']}/100), "
                    f"which is {gap} points below your strongest page ({strongest['page_type']} at {strongest['overall_score']}/100). "
                    f"This is likely your biggest funnel drop-off."
                )

        return {
            "start_url": start_url,
            "pages_analyzed": len(valid),
            "pages_failed": len(page_analyses) - len(valid),
            "average_score": round(avg_score, 1),
            "weakest_page": weakest,
            "strongest_page": strongest,
            "funnel_insight": funnel_insight,
            "pages": page_analyses,
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Multi-page analysis failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/redesign")
async def redesign_website(req: dict):
    """Generate an AI-powered redesign of a website based on identified issues.

    Takes the URL or an analysis_id, captures a fresh screenshot,
    and uses Gemini Vision to generate an improved HTML/CSS version.
    """
    from app.services.redesigner import generate_redesign

    url = req.get("url")
    if not url or not isinstance(url, str):
        raise HTTPException(status_code=400, detail="url is required (string)")
    if len(url) > settings.MAX_URL_LENGTH:
        raise HTTPException(status_code=400, detail=f"url too long (max {settings.MAX_URL_LENGTH})")

    # Security: validate URL to prevent SSRF
    try:
        url = validate_url(url, allow_local=settings.ALLOW_LOCAL_URLS)
    except URLValidationError as e:
        raise HTTPException(status_code=400, detail=f"Invalid URL: {e}")

    try:
        logger.info(f"Redesign: capturing {url}")
        capture_data = await capture_screenshot(url, mobile=False)
        screenshot_b64 = capture_data.get("screenshot", "")
        dom_data = capture_data.get("domData", {})
        performance = capture_data.get("performance", {})
        accessibility = capture_data.get("accessibility", {})

        # Compress screenshot for Gemini vision
        screenshot_bytes = None
        if screenshot_b64:
            try:
                screenshot_bytes = base64.b64decode(
                    compress_screenshot(screenshot_b64, max_width=1280, quality=50)
                )
            except Exception as e:
                logger.warning(f"Screenshot compression failed: {e}")

        # Get ML analysis
        ml_results = await run_ml_analysis(screenshot_b64)
        if not ml_results.get("saliency"):
            ml_results["saliency"] = generate_dom_attention(dom_data)

        # Compute scores
        text_content = dom_data.get("textContent", "")
        readability = compute_readability(text_content) if text_content else {}
        links = dom_data.get("links", [])
        info_scent = compute_info_scent("find key information", links)

        analysis_data = {
            "saliency": ml_results.get("saliency"),
            "aesthetics": ml_results.get("aesthetics"),
            "design_metrics": ml_results.get("design_metrics"),
            "dom_data": dom_data,
            "accessibility": accessibility,
            "performance": performance,
            "readability": readability,
            "info_scent": info_scent,
        }
        from app.services.scoring import compute_cognitive_load
        analysis_data["cognitive_load"] = compute_cognitive_load(dom_data)

        # Get issues to fix
        fix_suggestions = generate_fix_suggestions(analysis_data)
        if not fix_suggestions:
            fix_suggestions = [{"priority": "medium", "issue": "Enhance overall visual design",
                                "impact": "Make the page more modern and appealing"}]

        # Generate the redesign
        logger.info(f"Redesign: generating with {len(fix_suggestions)} issues")
        result = await generate_redesign(screenshot_bytes, analysis_data, fix_suggestions, url)

        if not result:
            raise HTTPException(status_code=502, detail="Failed to generate redesign")

        return {
            "html": result["html"],
            "metadata": result["metadata"],
            "original_scores": compute_scores(analysis_data),
            "issues_fixed": [
                {"issue": f.get("issue", ""), "priority": f.get("priority", "medium")}
                for f in fix_suggestions[:8]
            ],
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Redesign failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))


_REPO_PART_RE = __import__("re").compile(r"^[A-Za-z0-9._-]{1,100}$")
_FILE_PATH_RE = __import__("re").compile(r"^[A-Za-z0-9._/-]{1,200}$")


@app.post("/api/github/create-pr")
async def create_github_pr(req: dict):
    """Create a GitHub PR with CSS fix suggestions."""
    token = req.get("token")
    repo = req.get("repo")  # "owner/repo"
    css_content = req.get("css_content", "")
    file_path = req.get("file_path", "styles/perception-lab-fixes.css")

    # --- Input validation (prevents path traversal, format injection, oversized payloads) ---
    if not token or not isinstance(token, str) or len(token) > 200:
        raise HTTPException(status_code=400, detail="token is required (string, max 200 chars)")
    if not repo or not isinstance(repo, str):
        raise HTTPException(status_code=400, detail="repo is required")
    if not isinstance(css_content, str) or len(css_content) > 100_000:
        raise HTTPException(status_code=400, detail="css_content must be a string under 100KB")
    if not isinstance(file_path, str):
        raise HTTPException(status_code=400, detail="file_path must be a string")
    # Block path traversal
    if ".." in file_path or file_path.startswith("/") or file_path.startswith("\\"):
        raise HTTPException(status_code=400, detail="file_path may not contain '..' or start with /")
    if not _FILE_PATH_RE.match(file_path):
        raise HTTPException(status_code=400, detail="file_path may only contain letters, digits, '.', '_', '-', '/'")

    try:
        parts = repo.split("/")
        if len(parts) != 2:
            raise HTTPException(status_code=400, detail="repo must be owner/repo format")
        owner, repo_name = parts
        if not _REPO_PART_RE.match(owner) or not _REPO_PART_RE.match(repo_name):
            raise HTTPException(status_code=400, detail="repo owner/name must be alphanumeric with '.', '_', '-' only")

        headers = {"Authorization": f"token {token}", "Accept": "application/vnd.github.v3+json"}

        # Get default branch
        r = await http_client.get(f"https://api.github.com/repos/{owner}/{repo_name}", headers=headers)
        if r.status_code != 200:
            raise HTTPException(status_code=r.status_code, detail=f"GitHub API error: {r.text}")
        default_branch = r.json()["default_branch"]

        # Get latest commit SHA
        r = await http_client.get(f"https://api.github.com/repos/{owner}/{repo_name}/git/ref/heads/{default_branch}", headers=headers)
        sha = r.json()["object"]["sha"]

        # Create branch
        branch_name = f"perception-lab-fixes-{int(time.time())}"
        await http_client.post(f"https://api.github.com/repos/{owner}/{repo_name}/git/refs", headers=headers,
            json={"ref": f"refs/heads/{branch_name}", "sha": sha})

        # Create/update file
        import base64 as b64lib
        await http_client.put(f"https://api.github.com/repos/{owner}/{repo_name}/contents/{file_path}", headers=headers,
            json={"message": "fix(ux): Apply Perception Lab CSS fixes", "content": b64lib.b64encode(css_content.encode()).decode(),
                  "branch": branch_name})

        # Create PR
        r = await http_client.post(f"https://api.github.com/repos/{owner}/{repo_name}/pulls", headers=headers,
            json={"title": "UX Fixes from Perception Lab", "head": branch_name, "base": default_branch,
                  "body": "## Perception Lab UX Fixes\n\nAutomatically generated CSS fixes based on AI-powered UX analysis.\n\n[Powered by Perception Lab](https://perceptionlab.app)"})

        if r.status_code in (200, 201):
            return {"pr_url": r.json()["html_url"], "branch": branch_name}
        else:
            raise HTTPException(status_code=r.status_code, detail=r.text)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/health")
async def health():
    return {"status": "ok", "service": "api"}
