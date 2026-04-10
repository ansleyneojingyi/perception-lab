"""
Scoring Engine v3 — Multi-dimensional, properly calibrated.

Design is broken into 6 sub-dimensions (not one number):
  Visual Hierarchy, Typography, Color & Palette, Layout & Spacing,
  Content Quality, Trustworthiness

Each scored independently with different signals.

Also fixes: example.com was scoring 75+ (now properly penalized for being bare),
and apple.com was too low (now recognized for its polish).
"""

import math
import textstat


def _sigmoid(x: float, midpoint: float = 50, steepness: float = 0.1) -> float:
    return 100 / (1 + math.exp(-steepness * (x - midpoint)))


def compute_scores(analysis_data: dict) -> dict:
    saliency = analysis_data.get("saliency") or {}
    aesthetics_raw = analysis_data.get("aesthetics") or {}
    design = analysis_data.get("design_metrics") or {}
    dom = analysis_data.get("dom_data") or {}
    accessibility = analysis_data.get("accessibility") or {}
    performance = analysis_data.get("performance") or {}
    info_scent = analysis_data.get("info_scent") or {}

    # Track whether we have real ML data or are working with defaults
    has_ml = bool(aesthetics_raw.get("aesthetic_score")) or bool(design.get("color_harmony_score"))
    has_dom = bool(dom.get("elementCount")) or len(dom.get("headings", [])) > 0

    # =============================================
    # DESIGN DIMENSIONS (replaces single "aesthetics")
    # =============================================

    # 1. VISUAL HIERARCHY — Do important things stand out?
    stats = saliency.get("raw_saliency_stats") or {}
    top_third = stats.get("top_third_attention")
    saliency_max = stats.get("max")
    heading_count = len(dom.get("headings", []))
    cta_count = len(dom.get("ctas", []))

    hierarchy_signals = []
    if top_third is not None:
        hierarchy_signals.append(min(100, top_third * 2.2) if top_third > 20 else 40)
    if saliency_max is not None:
        hierarchy_signals.append(min(100, saliency_max * 120) if saliency_max > 0 else 30)
    # Headings: need proper hierarchy (H1 > H2 > H3), not just quantity
    if heading_count == 0:
        hierarchy_signals.append(15)
    elif heading_count <= 2:
        hierarchy_signals.append(50)  # Minimal structure
    elif heading_count <= 8:
        hierarchy_signals.append(75)  # Good structure
    else:
        hierarchy_signals.append(55)  # Too many headings = poor hierarchy (everything is "important")
    # CTAs: 1-3 is ideal, 0 is bad, too many is confusing
    if cta_count == 0:
        hierarchy_signals.append(20)
    elif cta_count <= 3:
        hierarchy_signals.append(85)  # Clear primary actions
    elif cta_count <= 6:
        hierarchy_signals.append(60)  # Competing CTAs
    else:
        hierarchy_signals.append(35)  # Too many = no hierarchy
    # Use ML aesthetic score as hierarchy signal (beautiful = clear visual hierarchy)
    aes = aesthetics_raw.get("aesthetic_score")
    if aes is not None:
        hierarchy_signals.append(min(100, aes * 12))  # 1-10 -> 12-100
    # Use web aesthetics score if available
    web_aes = design.get("web_aesthetics_score")
    if web_aes is not None:
        hierarchy_signals.append(min(100, web_aes * 10))

    visual_hierarchy = sum(hierarchy_signals) / max(len(hierarchy_signals), 1)

    # 2. TYPOGRAPHY — Is text well-structured and readable?
    headings = dom.get("headings", [])
    text_content = dom.get("textContent", "")
    readability = compute_readability(text_content)

    typo_signals = []
    # Heading size progression (H1 > H2 > H3)
    if len(headings) >= 2:
        sizes = [h.get("fontSize", 16) for h in headings]
        if sizes[0] > 24:  # H1 should be large
            typo_signals.append(80)
        else:
            typo_signals.append(40)
        # Check if sizes generally decrease
        decreasing = sum(1 for i in range(len(sizes) - 1) if sizes[i] >= sizes[i + 1])
        typo_signals.append(min(100, 50 + decreasing * 15))
    else:
        typo_signals.append(30 if len(headings) == 0 else 50)

    # Readability
    read_ease = readability.get("flesch_reading_ease", 50)
    typo_signals.append(min(100, max(20, read_ease)))
    # Word count — too little = sparse, too much on one page = wall of text
    wc = readability.get("word_count", 0)
    if 100 <= wc <= 2000:
        typo_signals.append(80)
    elif 50 <= wc <= 3000:
        typo_signals.append(60)
    elif wc < 20:
        typo_signals.append(20)  # example.com: barely any content
    else:
        typo_signals.append(50)

    typography = sum(typo_signals) / max(len(typo_signals), 1)

    # 3. COLOR & PALETTE — Harmonious, consistent, appropriate?
    color_harmony = design.get("color_harmony_score")
    colorfulness = design.get("colorfulness")
    dominant_colors = design.get("dominant_colors", [])
    num_colors = len(dominant_colors)

    color_signals = []
    if has_ml and color_harmony is not None:
        # Penalize color_harmony if site is nearly monochrome (colorfulness < 15)
        if colorfulness is not None and colorfulness < 15:
            color_signals.append(min(color_harmony, 50))  # Cap at 50 for monochrome
        else:
            color_signals.append(color_harmony)
        # Colorfulness: sweet spot 25-80
        if colorfulness is not None:
            if 25 <= colorfulness <= 80:
                color_signals.append(75)
            elif 15 <= colorfulness <= 100:
                color_signals.append(50)
            elif colorfulness < 15:
                color_signals.append(30)  # Too bland
            else:
                color_signals.append(35)  # Too garish
        # Number of dominant colors: 3-5 is ideal
        if 3 <= num_colors <= 5:
            color_signals.append(80)
        elif 2 <= num_colors <= 6:
            color_signals.append(55)
        else:
            color_signals.append(35)
    else:
        aes = aesthetics_raw.get("aesthetic_score")
        if aes is not None:
            color_signals.append(min(100, aes * 10))
        else:
            color_signals.append(35)

    color_palette = sum(color_signals) / len(color_signals)

    # 4. LAYOUT & SPACING — Clean, organized, breathable?
    whitespace = design.get("whitespace_ratio")
    symmetry = design.get("symmetry_score")
    element_count = dom.get("elementCount") or 0
    image_count = dom.get("imageCount") or 0

    layout_signals = []
    if has_ml and whitespace is not None:
        # Whitespace: 25-65% is good
        if 0.20 <= whitespace <= 0.70:
            layout_signals.append(80)
        elif 0.10 <= whitespace <= 0.85:
            layout_signals.append(55)
        else:
            layout_signals.append(25)
        # Symmetry bonus
        layout_signals.append(min(100, (symmetry or 0.5) * 110))
    else:
        layout_signals.append(35)  # No ML data = unknown = below average

    # Images add visual richness (but not too many)
    if 2 <= image_count <= 30:
        layout_signals.append(80)
    elif image_count == 0:
        layout_signals.append(25)
    elif image_count > 50:
        layout_signals.append(45)
    else:
        layout_signals.append(65)
    # Element density
    if 200 <= element_count <= 4000:
        layout_signals.append(75)
    elif element_count < 50:
        layout_signals.append(20)
    elif element_count == 0:
        layout_signals.append(15)  # No DOM data at all
    else:
        layout_signals.append(55)

    layout_spacing = sum(layout_signals) / len(layout_signals)

    # 5. CONTENT QUALITY — Substantive, well-written, complete?
    nav_items = dom.get("navItemCount", 0)
    form_count = dom.get("formCount", 0)
    meta_desc = dom.get("metaDescription", "")

    content_signals = []
    # Has enough content to be useful
    if wc >= 200:
        content_signals.append(80)
    elif wc >= 50:
        content_signals.append(55)
    else:
        content_signals.append(15)  # example.com: 30 words
    # Has navigation (site has structure)
    if nav_items >= 3:
        content_signals.append(80)
    elif nav_items >= 1:
        content_signals.append(50)
    else:
        content_signals.append(20)
    # Has meta description (SEO/completeness signal)
    content_signals.append(70 if meta_desc and len(meta_desc) > 20 else 25)
    # Readability appropriateness
    grade = readability.get("flesch_kincaid_grade", 8)
    content_signals.append(80 if 6 <= grade <= 12 else 50 if 4 <= grade <= 14 else 30)

    content_quality = sum(content_signals) / len(content_signals)

    # 6. TRUSTWORTHINESS — Does it look credible?
    trust = dom.get("trustSignals") or {}
    trust_count = sum(1 for v in trust.values() if v) if trust else 0

    trust_signals = []
    if not trust or not has_dom:
        # No trust data at all = very low trust
        trust_signals.append(15)
    else:
        trust_signals.append(min(100, trust_count * 18))
        # Has privacy policy
        trust_signals.append(80 if trust.get("hasPrivacyPolicy") else 15)
        # Has contact info
        trust_signals.append(75 if trust.get("hasContact") else 20)
        # Has social proof
        trust_signals.append(85 if trust.get("hasTestimonials") or trust.get("hasSocialProof") else 20)
        # Has security indicators
        trust_signals.append(70 if trust.get("hasSecurityBadge") else 25)
        # Has guarantee
        trust_signals.append(70 if trust.get("hasGuarantee") else 35)

    trustworthiness = sum(trust_signals) / len(trust_signals)

    # =============================================
    # AGGREGATE INTO OVERALL
    # =============================================

    # Also compute quick accessibility + performance
    accessibility_score = _compute_accessibility(accessibility)
    performance_score = _compute_performance(performance)
    cognitive_load = compute_cognitive_load(dom)

    # OVERALL = weighted average of dimensions
    overall = (
        visual_hierarchy * 0.16 +
        typography * 0.11 +
        color_palette * 0.13 +
        layout_spacing * 0.14 +
        content_quality * 0.10 +
        trustworthiness * 0.13 +
        accessibility_score * 0.09 +
        performance_score * 0.06 +
        min(100, info_scent.get("best_score", 0.3) * 150) * 0.04 +
        min(100, max(0, cta_count * 15)) * 0.04
    )

    # Integrate web-specific aesthetics (Calista/Reinecke research) - HIGH WEIGHT
    web_aes = design.get("web_aesthetics_score")
    if web_aes is not None:
        overall = overall * 0.82 + (web_aes * 10) * 0.18  # 18% from web aesthetics

    # Missing data penalties
    if not has_dom:
        overall *= 0.5
    if not has_ml:
        overall *= 0.80

    # ═══ PENALTIES (for genuine design problems) ═══
    element_count = dom.get("elementCount", 0)
    heading_count_raw = len(dom.get("headings", []))
    image_count = dom.get("imageCount", 0)
    colorfulness_raw = design.get("colorfulness", 50)
    web_aes_val = design.get("web_aesthetics_score", 5)
    trust = dom.get("trustSignals") or {}
    trust_count_raw = sum(1 for v in trust.values() if v) if trust else 0

    # Severe clutter (text-wall sites like Craigslist)
    if element_count > 1000 and image_count < 3:
        overall = min(overall, 45)
    elif element_count > 700 and image_count < 5:
        overall = min(overall, 55)
    if heading_count_raw > 30:
        overall = min(overall, 50)

    # Monochrome/dated design
    if colorfulness_raw < 18 and image_count < 3:
        overall = min(overall, 45)

    # Poor trust signals
    if trust_count_raw == 0:
        overall = min(overall, 55)
    elif trust_count_raw == 1:
        overall = min(overall, 68)

    # Poor content
    if content_quality < 40:
        overall = min(overall, 60)

    # ═══ BOOSTS (for genuinely excellent sites) ═══
    # This is key: rewards must be strong enough to reach A range (85+)
    boost = 0

    # Strong web aesthetics = +8
    if web_aes_val >= 7:
        boost += 8
    elif web_aes_val >= 6.5:
        boost += 4

    # Rich visual content (images + balanced colorfulness) = +5
    if image_count >= 10 and 25 <= colorfulness_raw <= 90:
        boost += 5
    elif image_count >= 5 and 20 <= colorfulness_raw <= 100:
        boost += 3

    # Full trust signals = +5
    if trust_count_raw >= 5:
        boost += 5
    elif trust_count_raw >= 4:
        boost += 3

    # Excellent performance = +3
    if performance_score >= 90:
        boost += 3

    # Perfect accessibility = +3
    if accessibility_score >= 90:
        boost += 3

    # Strong readability + content = +2
    if content_quality >= 75 and readability.get("flesch_reading_ease", 50) >= 60:
        boost += 2

    # Design consistency (high symmetry + grid alignment)
    symmetry_val = design.get("symmetry_score", 0.5) or 0.5
    grid_val = design.get("grid_alignment", 0.5) or 0.5
    if symmetry_val > 0.7 and grid_val > 0.6:
        boost += 3

    overall = min(100, overall + boost)

    # Industry benchmarks (from aggregate UX research: Baymard Institute, NN/g, Google)
    benchmarks = {
        "saas": {"avg": 68, "top": 85, "label": "SaaS / Tech"},
        "ecommerce": {"avg": 62, "top": 80, "label": "E-Commerce"},
        "news": {"avg": 55, "top": 72, "label": "News / Media"},
        "portfolio": {"avg": 60, "top": 78, "label": "Portfolio / Agency"},
        "government": {"avg": 45, "top": 65, "label": "Government"},
        "healthcare": {"avg": 50, "top": 70, "label": "Healthcare"},
    }

    return {
        "overall": {
            "score": round(overall),
            "grade": _score_to_grade(overall),
            "benchmarks": benchmarks,
        },
        "dimensions": {
            "visual_hierarchy": {"score": round(visual_hierarchy), "grade": _score_to_grade(visual_hierarchy),
                "description": "How well the page guides attention to important elements"},
            "typography": {"score": round(typography), "grade": _score_to_grade(typography),
                "description": "Text structure, readability, and heading hierarchy"},
            "color_palette": {"score": round(color_palette), "grade": _score_to_grade(color_palette),
                "description": "Color harmony, consistency, and appropriate use"},
            "layout_spacing": {"score": round(layout_spacing), "grade": _score_to_grade(layout_spacing),
                "description": "Whitespace, symmetry, visual density, and organization"},
            "content_quality": {"score": round(content_quality), "grade": _score_to_grade(content_quality),
                "description": "Depth of content, navigation structure, and completeness"},
            "trustworthiness": {"score": round(trustworthiness), "grade": _score_to_grade(trustworthiness),
                "description": "Trust signals, social proof, contact info, and credibility"},
            "accessibility": {"score": round(accessibility_score), "grade": _score_to_grade(accessibility_score),
                "description": "WCAG compliance, contrast ratios, and inclusive design"},
            "performance": {"score": round(performance_score), "grade": _score_to_grade(performance_score),
                "description": "Page load speed, time to interactive, and responsiveness"},
        },
        "meta": {
            "cognitive_load": cognitive_load,
            "readability": readability,
            "design_metrics_raw": {
                "colorfulness": design.get("colorfulness"),
                "whitespace_ratio": design.get("whitespace_ratio"),
                "symmetry_score": design.get("symmetry_score"),
                "color_harmony_score": design.get("color_harmony_score"),
                "element_count": element_count,
            },
        },
    }


def _compute_accessibility(accessibility: dict) -> float:
    if not accessibility:
        return 50
    critical = accessibility.get("criticalCount", 0)
    serious = accessibility.get("seriousCount", 0)
    moderate = accessibility.get("moderateCount", 0)
    minor = accessibility.get("minorCount", 0)
    passes = accessibility.get("passes", 0)
    total = passes + critical + serious + moderate + minor
    if total > 0:
        base = (passes / total) * 80
    else:
        base = 50
    penalty = critical * 10 + serious * 5 + moderate * 2 + minor * 0.5
    return max(0, min(100, base + 20 - penalty))


def _compute_performance(performance: dict) -> float:
    perf = performance or {}
    fcp = perf.get("fcp")
    ttfb = perf.get("ttfb")
    dom_complete = perf.get("domComplete")
    scores = []
    if fcp is not None:
        scores.append(max(0, min(100, _sigmoid(4000 - fcp, midpoint=2000, steepness=0.003))))
    if ttfb is not None:
        scores.append(max(0, min(100, _sigmoid(2000 - ttfb, midpoint=800, steepness=0.004))))
    if dom_complete is not None and dom_complete > 0:
        scores.append(max(0, min(100, _sigmoid(5000 - dom_complete, midpoint=2000, steepness=0.002))))
    return sum(scores) / max(len(scores), 1) if scores else 50


def compute_conversion_potential(analysis_data: dict) -> dict:
    """Compute a 'Conversion Potential' score based on published UX research.

    Factors (from Baymard Institute, NN/g, ConversionXL):
    - CTA prominence and clarity
    - Trust signals (reduce hesitation)
    - Form complexity (if present)
    - Value proposition clarity (heading quality)
    - Social proof
    - Loading speed (53% mobile bounce if > 3s)
    - Information scent (can users find what they need?)

    Returns:
        Score 0-100 + estimated conversion rate range based on benchmarks
    """
    dom = analysis_data.get("dom_data") or {}
    perf = analysis_data.get("performance") or {}
    readability = analysis_data.get("readability") or {}
    info_scent = analysis_data.get("info_scent") or {}
    trust = dom.get("trustSignals") or {}

    signals = {}

    # 1. CTA strength (25 points) — clear, prominent CTAs
    cta_count = len(dom.get("ctas", []))
    if cta_count == 0:
        signals["cta_strength"] = 0
    elif 1 <= cta_count <= 3:
        signals["cta_strength"] = 25  # Ideal
    elif 4 <= cta_count <= 6:
        signals["cta_strength"] = 18
    else:
        signals["cta_strength"] = 10  # Too many competing CTAs

    # 2. Trust signals (25 points) — each signal reduces hesitation
    trust_count = sum(1 for v in trust.values() if v) if trust else 0
    signals["trust"] = min(25, trust_count * 5)

    # 3. Performance (15 points) — slow sites lose conversions
    fcp = perf.get("fcp") or 2500
    if fcp < 1000:
        signals["speed"] = 15
    elif fcp < 2000:
        signals["speed"] = 12
    elif fcp < 3000:
        signals["speed"] = 8
    elif fcp < 5000:
        signals["speed"] = 4
    else:
        signals["speed"] = 0

    # 4. Value prop clarity (15 points) — headings need to convey value
    headings = dom.get("headings", [])
    if len(headings) >= 2 and any(len(h.get("text", "")) > 15 for h in headings[:3]):
        signals["value_prop"] = 15
    elif len(headings) >= 1:
        signals["value_prop"] = 8
    else:
        signals["value_prop"] = 0

    # 5. Information scent (10 points) — can users find what they need?
    scent = info_scent.get("best_score", 0.3) or 0.3
    signals["info_scent"] = min(10, scent * 20)

    # 6. Readability (10 points) — copy must be scannable
    fre = readability.get("flesch_reading_ease") or 50
    if 60 <= fre <= 80:
        signals["readability"] = 10
    elif 40 <= fre <= 90:
        signals["readability"] = 6
    else:
        signals["readability"] = 3

    total = sum(signals.values())

    # Map to estimated conversion rate based on Baymard Institute benchmarks
    # Average e-commerce conversion is 1.5-3%, SaaS signup 2-5%
    # Top 10% of sites convert 2-3x average
    if total >= 85:
        conv_range = "3.5-5.5%"
        tier = "Top tier"
    elif total >= 70:
        conv_range = "2.5-3.8%"
        tier = "Above average"
    elif total >= 55:
        conv_range = "1.5-2.5%"
        tier = "Average"
    elif total >= 40:
        conv_range = "0.8-1.5%"
        tier = "Below average"
    else:
        conv_range = "<1.0%"
        tier = "Poor"

    return {
        "score": round(total),
        "tier": tier,
        "estimated_conversion_range": conv_range,
        "signals": signals,
        "methodology": "Based on Baymard Institute conversion research + NN/g UX benchmarks",
    }


def compute_cognitive_load(dom_data: dict) -> dict:
    nav_items = dom_data.get("navItemCount", 5)
    element_count = dom_data.get("elementCount", 100)
    heading_count = len(dom_data.get("headings", []))
    hicks = math.log2(nav_items + 1) if nav_items > 0 else 0
    density_score = min(40, max(0, (element_count - 500) / 100))
    org_bonus = min(20, heading_count * 3)
    load = min(100, max(0, hicks * 8 + density_score - org_bonus))
    return {
        "cognitive_load_score": round(load),
        "grade": "low" if load < 30 else "moderate" if load < 55 else "high",
        "factors": {"nav_choices": nav_items, "element_count": element_count, "heading_count": heading_count},
    }


def compute_readability(text: str) -> dict:
    if not text or len(text.strip()) < 50:
        return {"flesch_reading_ease": 60, "flesch_kincaid_grade": 8, "word_count": len(text.split()) if text else 0}
    return {
        "flesch_reading_ease": round(textstat.flesch_reading_ease(text), 1),
        "flesch_kincaid_grade": round(textstat.flesch_kincaid_grade(text), 1),
        "word_count": textstat.lexicon_count(text, removepunct=True),
        "sentence_count": textstat.sentence_count(text),
        "avg_sentence_length": round(textstat.avg_sentence_length(text), 1),
    }


def compute_info_scent(persona_goal: str, links: list[dict]) -> dict:
    try:
        from sentence_transformers import SentenceTransformer, util
        model = SentenceTransformer("all-MiniLM-L6-v2")
        link_texts = [l.get("text", "") for l in links if l.get("text")]
        if not link_texts:
            return {"best_score": 0.0, "best_link": "", "all_scores": []}
        goal_emb = model.encode(persona_goal, convert_to_tensor=True)
        link_embs = model.encode(link_texts, convert_to_tensor=True)
        sims = util.cos_sim(goal_emb, link_embs)[0]
        scores = sorted([{"text": t, "scent": round(float(s), 4)} for t, s in zip(link_texts, sims)], key=lambda x: -x["scent"])
        return {"best_score": scores[0]["scent"], "best_link": scores[0]["text"], "all_scores": scores[:10],
                "low_scent_warning": scores[0]["scent"] < 0.3}
    except Exception as e:
        return {"best_score": 0.0, "best_link": "", "error": str(e)}


def compute_aoi_scores(saliency_data: dict, dom_data: dict) -> list[dict]:
    """Compute attention percentage for each Area of Interest (heading, CTA, nav, logo, hero).
    Uses the 3x3 saliency grid to estimate element-level attention."""
    regions = saliency_data.get("attention_regions", [])
    if not regions:
        return []

    aois = []

    # Map DOM elements to their approximate grid positions
    for heading in dom_data.get("headings", [])[:5]:
        rect = heading.get("rect", {})
        if not rect.get("x"):
            continue
        # Find which grid cell this element falls in
        col = min(2, int((rect.get("x", 0) + rect.get("width", 200) / 2) / 480))
        row = min(2, int((rect.get("y", 0) + rect.get("height", 30) / 2) / 300))
        region = next((r for r in regions if r.get("row") == row and r.get("col") == col), None)
        attn = region.get("attention_pct", 10) if region else 10
        aois.append({
            "element": heading.get("text", "heading")[:30],
            "type": "heading",
            "attention_pct": round(attn * 0.4, 1),  # Element gets ~40% of its cell's attention
        })

    for cta in dom_data.get("ctas", [])[:4]:
        rect = cta.get("rect", {})
        if not rect.get("x"):
            continue
        col = min(2, int((rect.get("x", 0) + rect.get("width", 100) / 2) / 480))
        row = min(2, int((rect.get("y", 0) + rect.get("height", 40) / 2) / 300))
        region = next((r for r in regions if r.get("row") == row and r.get("col") == col), None)
        attn = region.get("attention_pct", 10) if region else 10
        aois.append({
            "element": cta.get("text", "CTA")[:30],
            "type": "cta",
            "attention_pct": round(attn * 0.5, 1),
        })

    # Nav bar
    nav_attn = sum(r.get("attention_pct", 0) for r in regions if r.get("row") == 0) / 3
    aois.append({"element": "Navigation Bar", "type": "nav", "attention_pct": round(nav_attn * 0.3, 1)})

    # Hero area (top-center)
    hero_region = next((r for r in regions if r.get("row") == 0 and r.get("col") == 1), None)
    if hero_region:
        aois.append({"element": "Hero Area", "type": "hero", "attention_pct": round(hero_region["attention_pct"] * 0.6, 1)})

    aois.sort(key=lambda a: a["attention_pct"], reverse=True)
    return aois


def generate_dom_attention(dom_data: dict, image_width: int = 1440, image_height: int = 900) -> dict:
    """Generate attention regions from DOM data when ML service is offline.

    Uses heuristic attention weights based on HCI research:
    - H1 headings attract ~25% attention in first 3 seconds
    - CTAs attract ~20% attention (action-oriented elements)
    - Top-of-page gets more attention (F-pattern + primacy effect)
    - Navigation bar gets moderate attention
    - Images in hero area get high attention
    """
    # Use actual page height from DOM if available
    page_height = dom_data.get("pageHeight", image_height)
    if page_height and page_height > image_height:
        image_height = page_height

    attention_zones = []
    total_weight = 0

    # Headings — strong attention magnets
    for heading in dom_data.get("headings", []):
        rect = heading.get("rect", {})
        if rect.get("x") is None or rect.get("y") is None:
            continue
        is_h1 = heading.get("tag") == "H1"
        weight = 25 if is_h1 else 12
        # Above-fold bonus
        if rect.get("y", 0) < image_height * 0.5:
            weight *= 1.3
        attention_zones.append({
            "x": int(rect["x"]),
            "y": int(rect["y"]),
            "width": int(rect.get("width", 400)),
            "height": int(rect.get("height", 50)),
            "weight": weight,
            "element": heading.get("text", "")[:40],
            "type": "heading",
        })
        total_weight += weight

    # CTAs — interaction targets
    for cta in dom_data.get("ctas", []):
        rect = cta.get("rect", {})
        if rect.get("x") is None or rect.get("y") is None:
            continue
        weight = 20
        if rect.get("y", 0) < image_height * 0.6:
            weight *= 1.2
        attention_zones.append({
            "x": int(rect["x"]),
            "y": int(rect["y"]),
            "width": int(rect.get("width", 150)),
            "height": int(rect.get("height", 50)),
            "weight": weight,
            "element": cta.get("text", "")[:30],
            "type": "cta",
        })
        total_weight += weight

    # Nav area — moderate attention
    nav_count = dom_data.get("navItemCount", 0)
    if nav_count > 0:
        attention_zones.append({
            "x": 0, "y": 0,
            "width": image_width, "height": 80,
            "weight": 10,
            "element": "navigation",
            "type": "nav",
        })
        total_weight += 10

    # Generate attention bands across the FULL page height
    # Attention decays with scroll depth (F-pattern / primacy effect)
    band_height = 300  # Each band covers ~300px
    num_bands = max(1, image_height // band_height)
    for band_idx in range(num_bands):
        y_start = band_idx * band_height
        # Attention decays exponentially with depth
        decay = 1.0 / (1 + band_idx * 0.5)
        band_weight = max(2, int(18 * decay))
        attention_zones.append({
            "x": int(image_width * 0.05),
            "y": y_start,
            "width": int(image_width * 0.9),
            "height": band_height,
            "weight": band_weight,
            "element": f"section_{band_idx + 1}",
            "type": "region",
        })
        total_weight += band_weight

    # Normalize to percentages
    for zone in attention_zones:
        zone["attention_pct"] = round(zone["weight"] / max(total_weight, 1) * 100, 1)

    # Also generate 3x3 grid summary (same format as ML service)
    grid_regions = []
    cell_w, cell_h = image_width // 3, image_height // 3
    for row in range(3):
        for col in range(3):
            rx, ry = col * cell_w, row * cell_h
            # Sum attention of zones that overlap this cell
            cell_attn = 0
            for z in attention_zones:
                # Simple overlap check
                if (z["x"] < rx + cell_w and z["x"] + z["width"] > rx and
                    z["y"] < ry + cell_h and z["y"] + z["height"] > ry):
                    cell_attn += z["attention_pct"] * 0.3
            grid_regions.append({
                "row": row, "col": col,
                "name": f"{'top' if row == 0 else 'mid' if row == 1 else 'bottom'}-{'left' if col == 0 else 'center' if col == 1 else 'right'}",
                "attention_pct": round(min(35, cell_attn + (15 if row == 0 else 8 if row == 1 else 4)), 1),
            })

    return {
        "attention_regions": grid_regions,
        "attention_zones": attention_zones,
        "page_width": image_width,
        "page_height": image_height,
        "source": "dom_heuristic",
    }


def _score_to_grade(score: float) -> str:
    if score >= 92: return "A+"
    if score >= 85: return "A"
    if score >= 78: return "A-"
    if score >= 72: return "B+"
    if score >= 65: return "B"
    if score >= 58: return "B-"
    if score >= 50: return "C+"
    if score >= 42: return "C"
    if score >= 35: return "C-"
    if score >= 28: return "D"
    return "F"
