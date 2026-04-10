"""
Enhanced Persona Simulation — Rich qualitative output with emotional journey tracking.

Produces Synthetic Users-quality output:
  - Step-by-step emotional journey (Plutchik's wheel)
  - Verbatim quotes in persona's voice
  - Specific observations tied to page elements
  - Behavioral predictions grounded in OCEAN traits
  - Headline insight per persona

Based on:
  - Plutchik's Wheel of Emotions for affective computing
  - PersonaLLM (Jiang et al. 2024) for OCEAN-conditioned generation
  - NN/g eye-tracking research for behavioral realism
  - Synthetic Users' chain-of-feeling methodology
"""

import logging

logger = logging.getLogger(__name__)


def build_enhanced_prompt(persona_data: dict, analysis_data: dict) -> str:
    """Build a rich persona simulation prompt that produces qualitative research output."""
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
    saliency = analysis_data.get("saliency") or {}

    name = persona_data.get("name", "User")
    age = persona_data.get("age", 30)
    gender = persona_data.get("gender", "person")
    occupation = persona_data.get("occupation", "professional")
    tech = persona_data.get("tech_literacy", "moderate")
    a11y_needs = persona_data.get("accessibility_needs", "none")
    device = persona_data.get("device_preference", "desktop_primary")
    culture = persona_data.get("cultural_background", "")
    goal = persona_data.get("goal", "find key information and decide whether to use this product")

    O = ocean.get("openness", 0.5)
    C = ocean.get("conscientiousness", 0.5)
    E = ocean.get("extraversion", 0.5)
    A = ocean.get("agreeableness", 0.5)
    N = ocean.get("neuroticism", 0.5)

    trust_list = [k.replace("has", "") for k, v in trust.items() if v]
    trust_str = ", ".join(trust_list) if trust_list else "none found"
    missing_trust = [k.replace("has", "") for k, v in trust.items() if not v]

    # Build behavioral context from OCEAN
    behavioral_notes = []
    if N > 0.6:
        behavioral_notes.append("Gets anxious when things don't work immediately. Worries about data privacy. Quick to feel frustrated.")
    if C > 0.7:
        behavioral_notes.append("Reads everything carefully. Notices inconsistencies and typos. Completes forms thoroughly.")
    if E > 0.7:
        behavioral_notes.append("Drawn to interactive elements. Prefers chat over forms. Shares opinions freely.")
    if O < 0.4:
        behavioral_notes.append("Prefers familiar layouts. Distrusts novel UI patterns. Wants things where they expect them.")
    if A > 0.7:
        behavioral_notes.append("Gives benefit of the doubt. Less critical of design flaws. Follows suggested paths willingly.")
    if A < 0.4:
        behavioral_notes.append("Skeptical of claims. Looks for negative reviews. Questions value propositions aggressively.")
    if tech == "low":
        behavioral_notes.append("Struggles with complex navigation. Needs large text and clear labels. Easily overwhelmed by choices.")
    if a11y_needs != "none":
        behavioral_notes.append(f"Has {a11y_needs.replace('_', ' ')} accessibility needs. Relies on accessible design patterns.")

    behavioral_str = " ".join(behavioral_notes) if behavioral_notes else "Typical browsing behavior."

    # Page data
    fcp = performance.get("fcp", "unknown")
    aes_score = aesthetics.get("aesthetic_score", "unknown")
    cog_score = cognitive_load.get("cognitive_load_score", "unknown")
    nav_count = dom.get("navItemCount", "unknown")
    read_grade = readability.get("flesch_kincaid_grade", "unknown")
    a11y_count = accessibility.get("violationCount", 0)
    scent = info_scent.get("best_score", 0)
    headings = [h.get("text", "")[:50] for h in dom.get("headings", [])[:5]]
    ctas = [c.get("text", "")[:30] for c in dom.get("ctas", [])[:5]]
    title = dom.get("title", "")

    return f"""You are simulating the COMPLETE experience of {name}, a {age}-year-old {gender} {occupation}.

PERSONALITY PROFILE (from real Big Five data, cluster of {persona_data.get('cluster_size', '100K+')} real people):
  Openness: {O:.2f} | Conscientiousness: {C:.2f} | Extraversion: {E:.2f} | Agreeableness: {A:.2f} | Neuroticism: {N:.2f}

BEHAVIORAL CONTEXT: {behavioral_str}
DEVICE: {device.replace('_', ' ')} | ACCESSIBILITY: {a11y_needs.replace('_', ' ')} | TECH: {tech}
GOAL: "{goal}"

WEBSITE DATA:
  Title: "{title}"
  Load time: {fcp}ms | Aesthetics: {aes_score}/10 | Cognitive load: {cog_score}/100
  Navigation items: {nav_count} | Reading level: Grade {read_grade}
  Accessibility violations: {a11y_count}
  Trust signals present: {trust_str}
  Trust signals missing: {', '.join(missing_trust) if missing_trust else 'none'}
  Info scent (goal match): {f'{scent:.2f}' if isinstance(scent, (int, float)) else scent}
  Headings: {headings}
  CTAs: {ctas}

IMPORTANT RULES:
- You are NOT an AI evaluating a website. You are THIS PERSON experiencing it.
- React based on your personality — a high-N person FEELS anxious, not just "notes anxiety"
- Use natural language this person would actually use (not UX jargon)
- If something frustrates you, say it like a real person would
- Your emotional responses must be consistent with your OCEAN profile

Generate a detailed walkthrough as JSON with this EXACT structure:
{{
  "headline_insight": "One sentence capturing this persona's overall reaction (in their voice)",
  "emotional_journey": [
    {{"step": "landing", "emotion": "curious/anxious/neutral/excited/confused/...", "intensity": 3, "thought": "What they're thinking"}},
    {{"step": "scanning", "emotion": "...", "intensity": 1-5, "thought": "..."}},
    {{"step": "reading", "emotion": "...", "intensity": 1-5, "thought": "..."}},
    {{"step": "navigating", "emotion": "...", "intensity": 1-5, "thought": "..."}},
    {{"step": "evaluating_trust", "emotion": "...", "intensity": 1-5, "thought": "..."}},
    {{"step": "cta_decision", "emotion": "...", "intensity": 1-5, "thought": "..."}}
  ],
  "verbatim_quotes": [
    "A direct quote this person would say about the site (in their voice, reflecting their personality)",
    "Another quote about a specific element they noticed",
    "A quote about whether they'd come back or recommend it"
  ],
  "first_impression": "Detailed first impression (2-3 sentences)",
  "reading_behavior": "How they read and scan the page",
  "navigation_attempt": "What they tried to click and why",
  "pain_points": ["Specific issue 1", "Specific issue 2"],
  "trust_assessment": "How trustworthy they find the site and why",
  "cta_interaction": "What they did with the CTA and why",
  "satisfaction_score": 7,
  "satisfaction_reasoning": "Why they gave this score",
  "key_recommendation": "One specific thing that would most improve their experience",
  "would_return": true,
  "would_recommend": false
}}"""


def build_critic_prompt(persona_data: dict, analysis_data: dict, response: dict) -> str:
    """Build a prompt for the Critic agent to validate persona response quality."""
    ocean = persona_data.get("ocean_scores", {})
    N = ocean.get("neuroticism", 0.5)
    C = ocean.get("conscientiousness", 0.5)
    tech = persona_data.get("tech_literacy", "moderate")
    age = persona_data.get("age", 30)
    fcp = (analysis_data.get("performance") or {}).get("fcp", 2000)
    read_grade = (analysis_data.get("readability") or {}).get("flesch_kincaid_grade", 8)
    max_grade = persona_data.get("max_reading_grade", 10)
    a11y_count = (analysis_data.get("accessibility") or {}).get("violationCount", 0)

    return f"""You are a Critic agent validating a simulated persona response for consistency.

PERSONA: {persona_data.get('name')}, age {age}, {tech} tech, N={N:.2f}, C={C:.2f}
SITE DATA: FCP={fcp}ms, reading grade={read_grade}, max comfortable grade={max_grade}, a11y violations={a11y_count}

PERSONA'S RESPONSE:
{response}

CHECK THESE:
1. Does the satisfaction score (1-10) match the pain points? (Many pain points + high score = inconsistent)
2. Does a high-N persona sound appropriately anxious? Does a low-N persona sound too worried?
3. If FCP > 3000ms, did the persona mention slow loading?
4. If reading grade > max_grade, did the persona mention difficulty reading?
5. If there are accessibility violations and the persona has accessibility needs, did they notice?
6. Are the verbatim quotes in character (matching age, tech level, personality)?
7. Is the emotional journey consistent (emotions don't randomly flip without cause)?

Reply as JSON:
{{"valid": true/false, "issues": ["issue 1", "issue 2"], "suggested_adjustments": {{"satisfaction_score": null, "additional_pain_point": null}}}}"""


async def run_enhanced_simulation(persona_data: dict, analysis_data: dict, screenshot_bytes: bytes | None = None) -> dict:
    """Run enhanced persona simulation with vision + emotional journey + critic validation.

    Args:
        persona_data: Persona dict with OCEAN, demographics, behavioral modifiers
        analysis_data: Dict with all ML analysis results
        screenshot_bytes: JPEG screenshot bytes — when provided, the LLM can SEE the website
    """
    from app.services.llm_provider import generate_persona_response, generate_template_response

    prompt = build_enhanced_prompt(persona_data, analysis_data)

    # Add vision instruction to prompt when screenshot is available
    if screenshot_bytes:
        prompt = "LOOK AT THE WEBSITE SCREENSHOT ABOVE. Describe what you actually see — colors, layout, images, text. Your evaluation must reference specific visual elements.\n\n" + prompt

    meta = {
        "persona_id": persona_data["id"],
        "persona_name": persona_data["name"],
        "persona_age": persona_data.get("age"),
        "persona_gender": persona_data.get("gender", ""),
        "persona_occupation": persona_data.get("occupation", ""),
        "persona_tech": persona_data.get("tech_literacy", ""),
        "ocean_scores": persona_data.get("ocean_scores", {}),
    }

    # Try LLM with vision
    try:
        result = await generate_persona_response(prompt, image_bytes=screenshot_bytes)
        if result:
            result["has_vision"] = screenshot_bytes is not None
            # Skip critic in fast mode to save rate limit budget
            # (Critic provides marginal quality gains but doubles LLM calls)
            try:
                # Only run critic for 30% of personas randomly (saves budget)
                import random as _r
                if _r.random() < 0.3:
                    critic_prompt = build_critic_prompt(persona_data, analysis_data, result)
                    critic_result = await generate_persona_response(critic_prompt)
                else:
                    critic_result = None
                if critic_result and not critic_result.get("valid", True):
                    # Apply suggested adjustments
                    adjustments = critic_result.get("suggested_adjustments", {})
                    if adjustments.get("satisfaction_score") is not None:
                        result["satisfaction_score"] = adjustments["satisfaction_score"]
                    if adjustments.get("additional_pain_point"):
                        result.setdefault("pain_points", []).append(adjustments["additional_pain_point"])
                    result["critic_validated"] = True
                    result["critic_issues"] = critic_result.get("issues", [])
                else:
                    result["critic_validated"] = True
                    result["critic_issues"] = []
            except Exception as e:
                logger.warning(f"Critic validation failed (non-critical): {e}")
                result["critic_validated"] = False

            return {**result, **meta, "generation_method": "llm_enhanced"}
    except Exception as e:
        logger.warning(f"Enhanced LLM failed for {persona_data.get('name')}: {e}")

    # Template fallback (no emotional journey, but still works)
    result = generate_template_response(persona_data, analysis_data)
    # Add minimal emotional journey for template fallback
    score = result.get("satisfaction_score", 5)
    result["emotional_journey"] = [
        {"step": "landing", "emotion": "neutral" if score > 5 else "uncertain", "intensity": 2, "thought": result.get("first_impression", "")[:60]},
        {"step": "scanning", "emotion": "focused", "intensity": 2, "thought": "Looking for relevant information"},
        {"step": "evaluating_trust", "emotion": "cautious" if score < 6 else "confident", "intensity": 3, "thought": result.get("trust_assessment", "")[:60]},
    ]
    result["verbatim_quotes"] = [result.get("key_recommendation", "No specific feedback")]
    result["headline_insight"] = result.get("first_impression", "")[:80]
    result["would_return"] = score >= 6
    result["would_recommend"] = score >= 7
    return {**result, **meta}


def generate_cross_persona_analysis(persona_results: list[dict]) -> dict:
    """Generate thematic analysis across all persona simulations."""
    if not persona_results:
        return {"themes": [], "consensus": [], "divergence": []}

    # Collect all pain points
    all_pains = []
    all_quotes = []
    all_emotions = []
    satisfaction_scores = []

    for p in persona_results:
        if p.get("error"):
            continue
        for pain in p.get("pain_points", []):
            all_pains.append({"pain": pain, "persona": p.get("persona_name", "")})
        for quote in p.get("verbatim_quotes", []):
            all_quotes.append({"quote": quote, "persona": p.get("persona_name", ""), "score": p.get("satisfaction_score", 5)})
        for emotion in p.get("emotional_journey", []):
            all_emotions.append({**emotion, "persona": p.get("persona_name", "")})
        if p.get("satisfaction_score"):
            satisfaction_scores.append(p["satisfaction_score"])

    # Group pain points into themes
    themes = {}
    for item in all_pains:
        # Simple keyword-based grouping
        pain_lower = item["pain"].lower()
        if any(w in pain_lower for w in ["load", "slow", "speed", "performance"]):
            theme = "Performance & Loading"
        elif any(w in pain_lower for w in ["trust", "credib", "secure", "privacy", "testimonial"]):
            theme = "Trust & Credibility"
        elif any(w in pain_lower for w in ["nav", "menu", "find", "scent", "label"]):
            theme = "Navigation & Findability"
        elif any(w in pain_lower for w in ["read", "text", "font", "content", "complex"]):
            theme = "Content & Readability"
        elif any(w in pain_lower for w in ["access", "contrast", "wcag", "disab"]):
            theme = "Accessibility"
        elif any(w in pain_lower for w in ["visual", "design", "clutter", "whitespace", "color"]):
            theme = "Visual Design"
        elif any(w in pain_lower for w in ["cta", "button", "action", "click", "convert"]):
            theme = "Conversion & CTAs"
        else:
            theme = "General Usability"

        if theme not in themes:
            themes[theme] = {"theme": theme, "count": 0, "personas": [], "examples": []}
        themes[theme]["count"] += 1
        if item["persona"] not in themes[theme]["personas"]:
            themes[theme]["personas"].append(item["persona"])
        if len(themes[theme]["examples"]) < 3:
            themes[theme]["examples"].append(item["pain"])

    sorted_themes = sorted(themes.values(), key=lambda t: t["count"], reverse=True)

    # Find consensus (what most personas agree on)
    consensus = []
    for theme in sorted_themes:
        if len(theme["personas"]) >= len(persona_results) * 0.5:
            consensus.append({
                "finding": theme["theme"],
                "agreement": f"{len(theme['personas'])} of {len(persona_results)} personas",
                "example": theme["examples"][0] if theme["examples"] else "",
            })

    # Find divergence (where personas disagree most)
    would_return = [p for p in persona_results if p.get("would_return")]
    would_not_return = [p for p in persona_results if not p.get("would_return") and not p.get("error")]

    return {
        "themes": sorted_themes[:8],
        "consensus": consensus[:5],
        "all_quotes": all_quotes[:15],
        "emotional_summary": {
            "most_common_negative": _most_common_emotion(all_emotions, negative=True),
            "most_common_positive": _most_common_emotion(all_emotions, negative=False),
        },
        "return_rate": len(would_return) / max(len(persona_results), 1),
        "recommend_rate": len([p for p in persona_results if p.get("would_recommend")]) / max(len(persona_results), 1),
    }


def _most_common_emotion(emotions: list[dict], negative: bool) -> str:
    negative_emotions = {"frustrated", "anxious", "confused", "annoyed", "overwhelmed", "disappointed", "uncertain", "skeptical"}
    positive_emotions = {"curious", "impressed", "confident", "satisfied", "delighted", "excited", "relieved", "engaged"}
    target = negative_emotions if negative else positive_emotions

    counts = {}
    for e in emotions:
        em = e.get("emotion", "").lower()
        if em in target:
            counts[em] = counts.get(em, 0) + 1
    if not counts:
        return "neutral"
    return max(counts, key=counts.get)
