"""
LLM Provider — Multi-provider support with fallback chain + VISION support.

Priority order:
  1. Gemini 2.5 Flash (free, multimodal — sees the screenshot)
  2. Groq (free tier, Llama 4 Scout vision model)
  3. OpenRouter (free vision models — llama-3.2-11b-vision)
  4. Template-based fallback (NO LLM, pure rule-based — always works)

All providers support image input for visual UX evaluation.
"""

import os
import json
import base64
import logging
import time

logger = logging.getLogger(__name__)

LLM_PROVIDER = os.environ.get("LLM_PROVIDER", "auto")
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
GROQ_API_KEY = os.environ.get("GROQ_API_KEY", "")
OPENROUTER_API_KEY = os.environ.get("OPENROUTER_API_KEY", "")

# Circuit breaker — when a provider returns 429, skip it for N seconds
_rate_limited_until: dict[str, float] = {}


def _is_rate_limited(provider: str) -> bool:
    return _rate_limited_until.get(provider, 0) > time.time()


def _mark_rate_limited(provider: str, seconds: int = 60):
    _rate_limited_until[provider] = time.time() + seconds
    logger.info(f"Circuit breaker: {provider} marked rate-limited for {seconds}s")


async def generate_persona_response(prompt: str, image_bytes: bytes | None = None) -> dict | None:
    """Generate persona simulation response using the best available provider.

    Args:
        prompt: Text prompt for the persona simulation
        image_bytes: Optional JPEG screenshot bytes for multimodal evaluation.
                     When provided, the LLM can SEE the actual website.
    """
    if LLM_PROVIDER == "template":
        return None

    providers = []
    if LLM_PROVIDER == "auto":
        if GEMINI_API_KEY: providers.append("gemini")
        if GROQ_API_KEY: providers.append("groq")
        if OPENROUTER_API_KEY: providers.append("openrouter")
    else:
        providers = [LLM_PROVIDER]

    for provider in providers:
        # Circuit breaker — skip providers that recently rate-limited
        if _is_rate_limited(provider):
            continue
        try:
            if provider == "gemini":
                return await _call_gemini(prompt, image_bytes)
            elif provider == "groq":
                return await _call_groq(prompt, image_bytes)
            elif provider == "openrouter":
                return await _call_openrouter(prompt, image_bytes)
        except Exception as e:
            err_str = str(e)
            if "429" in err_str or "RESOURCE_EXHAUSTED" in err_str or "rate" in err_str.lower():
                _mark_rate_limited(provider, 120)
            logger.warning(f"{provider} failed: {err_str[:150]}, trying next...")
            continue

    return None


async def _call_gemini(prompt: str, image_bytes: bytes | None = None) -> dict:
    """Call Gemini 2.5 Flash with optional image input."""
    from google import genai
    from google.genai import types

    client = genai.Client(api_key=GEMINI_API_KEY)

    contents = []
    if image_bytes:
        contents.append(types.Part.from_bytes(data=image_bytes, mime_type="image/jpeg"))
    contents.append(prompt)

    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=contents,
        config={"response_mime_type": "application/json", "temperature": 0.8},
    )
    return json.loads(response.text)


async def _call_groq(prompt: str, image_bytes: bytes | None = None) -> dict:
    """Call Groq with optional image input (Llama 4 Scout for vision, Llama 3.3 for text)."""
    import httpx

    if image_bytes:
        model = "meta-llama/llama-4-scout-17b-16e-instruct"
        b64_img = base64.b64encode(image_bytes).decode()
        user_content = [
            {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64_img}"}},
            {"type": "text", "text": prompt},
        ]
    else:
        model = "llama-3.3-70b-versatile"
        user_content = prompt

    async with httpx.AsyncClient() as client:
        response = await client.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers={"Authorization": f"Bearer {GROQ_API_KEY}", "Content-Type": "application/json"},
            json={
                "model": model,
                "messages": [
                    {"role": "system", "content": "You are a UX research assistant. Always respond with valid JSON only."},
                    {"role": "user", "content": user_content},
                ],
                "temperature": 0.8,
                "response_format": {"type": "json_object"},
            },
            timeout=45.0,
        )
        response.raise_for_status()
        data = response.json()
        return json.loads(data["choices"][0]["message"]["content"])


async def _call_openrouter(prompt: str, image_bytes: bytes | None = None) -> dict:
    """Call OpenRouter with optional image input."""
    import httpx

    if image_bytes:
        model = "meta-llama/llama-3.2-11b-vision-instruct:free"
        b64_img = base64.b64encode(image_bytes).decode()
        user_content = [
            {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64_img}"}},
            {"type": "text", "text": prompt},
        ]
    else:
        model = "openrouter/free"
        user_content = prompt

    async with httpx.AsyncClient() as client:
        response = await client.post(
            "https://openrouter.ai/api/v1/chat/completions",
            headers={"Authorization": f"Bearer {OPENROUTER_API_KEY}", "Content-Type": "application/json"},
            json={
                "model": model,
                "messages": [
                    {"role": "system", "content": "You are a UX research assistant. Always respond with valid JSON only."},
                    {"role": "user", "content": user_content},
                ],
                "temperature": 0.8,
            },
            timeout=45.0,
        )
        response.raise_for_status()
        data = response.json()
        return json.loads(data["choices"][0]["message"]["content"])


def generate_template_response(persona_data: dict, analysis_data: dict) -> dict:
    """
    Pure rule-based persona simulation — NO LLM required.
    Uses OCEAN scores + analysis data to deterministically generate a walkthrough.
    Less creative than LLM, but instant, free, and always works.
    """
    ocean = persona_data.get("ocean_scores", {})
    behavior = persona_data.get("behavioral_modifiers", {})
    dom = analysis_data.get("dom_data") or {}
    accessibility = analysis_data.get("accessibility") or {}
    performance = analysis_data.get("performance") or {}
    readability = analysis_data.get("readability") or {}
    cognitive_load = analysis_data.get("cognitive_load") or {}
    aesthetics = analysis_data.get("aesthetics") or {}
    info_scent = analysis_data.get("info_scent") or {}
    trust = dom.get("trustSignals") or {}

    name = persona_data.get("name", "User")
    age = persona_data.get("age", 30)
    tech = persona_data.get("tech_literacy", "moderate")
    N = ocean.get("neuroticism", 0.5)
    A = ocean.get("agreeableness", 0.5)
    C = ocean.get("conscientiousness", 0.5)
    E = ocean.get("extraversion", 0.5)
    O = ocean.get("openness", 0.5)

    cog_score = cognitive_load.get("cognitive_load_score", 50)
    a11y_violations = accessibility.get("violationCount", 0)
    fcp = performance.get("fcp", 2000)
    nav_count = dom.get("navItemCount", 5)
    aes_score = aesthetics.get("aesthetic_score", 5)
    read_grade = readability.get("flesch_kincaid_grade", 8)
    max_grade = persona_data.get("max_reading_grade", 10)
    best_scent = info_scent.get("best_score", 0.5)
    trust_count = sum(1 for v in trust.values() if v)

    if fcp < 1000:
        first_impression = f"The page loads quickly, which makes a good initial impression."
    elif fcp < 2500:
        first_impression = f"The page loads at an acceptable speed."
    else:
        first_impression = f"The page feels slow to load ({fcp}ms), which is frustrating."

    if aes_score > 6:
        first_impression += f" The design looks clean and professional."
    elif aes_score > 4:
        first_impression += f" The design is adequate but not particularly memorable."
    else:
        first_impression += f" The visual design feels dated or cluttered."

    pain_points = []
    if cog_score > 60:
        pain_points.append(f"The page feels overwhelming with {nav_count} navigation items and high visual density (cognitive load: {cog_score}/100).")
    if read_grade > max_grade:
        pain_points.append(f"The text is written at grade {read_grade:.0f} level, which is above this persona's comfortable reading level of grade {max_grade}.")
    if a11y_violations > 2:
        pain_points.append(f"There are {a11y_violations} accessibility violations that affect usability.")
    if best_scent < 0.3:
        pain_points.append(f"Navigation labels don't clearly match this persona's goals (information scent: {best_scent:.2f}).")
    if trust_count < 3 and N > 0.5:
        pain_points.append(f"Not enough trust signals found ({trust_count}/6) — this makes a cautious user uncomfortable.")

    if trust_count >= 4:
        trust_assessment = "The presence of testimonials, security badges, and other trust signals provides reasonable confidence."
    elif trust_count >= 2:
        trust_assessment = "Some trust signals are present, but more social proof would help."
    else:
        trust_assessment = "Very few trust signals found. This persona would hesitate to share any personal information."

    cta_count = len(dom.get("ctas", []))
    if cta_count > 0 and best_scent > 0.5 and cog_score < 50:
        cta_interaction = "Would likely click the main CTA — it's visible and the path to it is clear."
    elif cta_count > 0 and (N > 0.6 or tech == "low"):
        cta_interaction = "Would hesitate before clicking — needs more reassurance or clearer description of what happens next."
    elif cta_count == 0:
        cta_interaction = "No clear CTA was found, which means this persona has no obvious next step."
    else:
        cta_interaction = "Might eventually click the CTA after exploring other content first, but the path isn't immediately obvious."

    score = 7.0
    if fcp > 3000: score -= 1.5
    elif fcp > 2000: score -= 0.5
    if cog_score > 70: score -= 1.5
    elif cog_score > 50: score -= 0.5
    if a11y_violations > 3: score -= 1.0
    if read_grade > max_grade + 2: score -= 1.0
    if best_scent < 0.3: score -= 1.0
    if trust_count < 2 and N > 0.5: score -= 1.0
    if aes_score > 6: score += 0.5
    score = max(1, min(10, round(score)))

    pattern = behavior.get("reading_pattern", "f-pattern")
    reading_behavior = {
        "thorough": "Reads the page carefully from top to bottom, examining each section before scrolling.",
        "scanner": "Quickly scans the page, looking for headings and visual elements that stand out.",
        "f-pattern": "Follows a typical F-pattern — reads the top, then scans the left side for interesting headings.",
        "explorer": "Jumps around the page exploring different sections in a non-linear order.",
        "sequential": "Reads linearly from top to bottom, needing clear structure to follow along.",
    }.get(pattern, "Scans the page in a typical web browsing pattern.")

    if cog_score > 60:
        rec = "Simplify the navigation and reduce visual clutter — this is the biggest barrier to engagement."
    elif best_scent < 0.3:
        rec = "Improve navigation labels to better match what users are looking for."
    elif a11y_violations > 2:
        rec = f"Fix the {a11y_violations} accessibility violations — they affect both usability and legal compliance."
    elif read_grade > max_grade:
        rec = f"Simplify the content to grade {max_grade} reading level for this audience."
    elif trust_count < 3:
        rec = "Add more trust signals (testimonials, security badges, contact info) above the fold."
    else:
        rec = "The page is generally well-structured. Focus on minor performance and aesthetic improvements."

    return {
        "first_impression": first_impression,
        "reading_behavior": reading_behavior,
        "navigation_attempt": f"Follows the {pattern} pattern, looking for links that match their goal.",
        "pain_points": pain_points,
        "trust_assessment": trust_assessment,
        "cta_interaction": cta_interaction,
        "satisfaction_score": score,
        "satisfaction_reasoning": f"Score of {score}/10 based on: performance ({fcp}ms FCP), cognitive load ({cog_score}/100), {a11y_violations} a11y issues, aesthetics ({aes_score:.1f}/10), and {trust_count}/6 trust signals.",
        "key_recommendation": rec,
        "generation_method": "template",
    }
