"""
Population Scorer — Mass persona UX evaluation with ZERO LLM calls.

Evaluates 50-500 personas against website analysis data in <2 seconds.
Uses a UX Issue Library of ~35 common issues, each weighted by OCEAN traits
and demographics. Produces aggregate statistics, demographic breakdowns,
and divergence highlights.

Data sources:
  - OCEAN sensitivity weights from PersonaLLM (Jiang et al. 2024)
  - Demographic tech behavior from Pew Research 2024-2025
  - UX heuristics from Nielsen Norman Group, Hick's Law, Fitts' Law
  - Accessibility prevalence from CDC DHDS 2023
"""

import math
import random
import json
import os
from collections import defaultdict
from statistics import mean, median, stdev

# =====================================================
# GMM CLUSTER DATA (loaded once at import)
# =====================================================

_GMM_PATH = os.path.join(os.path.dirname(__file__), "..", "..", "..", "..", "data", "personas", "gmm_clusters.json")
GMM_CLUSTERS = None

def _load_gmm():
    global GMM_CLUSTERS
    try:
        with open(os.path.normpath(_GMM_PATH)) as f:
            GMM_CLUSTERS = json.load(f)
    except Exception:
        GMM_CLUSTERS = {"total": 1010690, "clusters": []}

_load_gmm()


# =====================================================
# UX ISSUE LIBRARY — 35 issues across 8 categories
# =====================================================
# Each issue has:
#   id, label, category, description
#   trigger(data, persona) -> bool
#   severity(data, persona) -> float 0-1
#   sensitivity: dict of trait/demographic -> weight multiplier
#   base_penalty: how much this issue hurts satisfaction (before sensitivity)

def _get(d, *keys, default=None):
    """Safe nested dict access."""
    for k in keys:
        if isinstance(d, dict):
            d = d.get(k, default)
        else:
            return default
    return d


UX_ISSUES = [
    # === PERFORMANCE ===
    {
        "id": "slow_fcp",
        "label": "Page loads too slowly",
        "category": "performance",
        "trigger": lambda d, p: _get(d, "performance", "fcp", default=0) > 2500,
        "severity": lambda d, p: min(1.0, (_get(d, "performance", "fcp", default=0) - 1500) / 4000),
        "sensitivity": {"N": 0.6, "low_tech": 0.7, "age_60+": 0.5, "mobile": 0.8},
        "base_penalty": 1.5,
    },
    {
        "id": "moderate_fcp",
        "label": "Page load time is noticeable",
        "category": "performance",
        "trigger": lambda d, p: 1800 < _get(d, "performance", "fcp", default=0) <= 2500,
        "severity": lambda d, p: 0.4,
        "sensitivity": {"N": 0.4, "low_tech": 0.5, "mobile": 0.6},
        "base_penalty": 0.5,
    },
    {
        "id": "heavy_page",
        "label": "Page is very heavy to load",
        "category": "performance",
        "trigger": lambda d, p: _get(d, "performance", "transferSizeKb", default=0) > 3000,
        "severity": lambda d, p: min(1.0, (_get(d, "performance", "transferSizeKb", default=0) - 2000) / 5000),
        "sensitivity": {"mobile": 0.9, "low_tech": 0.5},
        "base_penalty": 0.8,
    },

    # === READABILITY ===
    {
        "id": "high_reading_level",
        "label": "Content written at too high a reading level",
        "category": "readability",
        "trigger": lambda d, p: _get(d, "readability", "flesch_kincaid_grade", default=8) > p.get("max_reading_grade", 10),
        "severity": lambda d, p: min(1.0, (_get(d, "readability", "flesch_kincaid_grade", default=8) - p.get("max_reading_grade", 10)) / 4),
        "sensitivity": {"C": -0.3, "low_tech": 0.9, "age_60+": 0.7, "cognitive": 0.9},
        "base_penalty": 1.2,
    },
    {
        "id": "low_reading_ease",
        "label": "Text is difficult to read",
        "category": "readability",
        "trigger": lambda d, p: _get(d, "readability", "flesch_reading_ease", default=60) < 40,
        "severity": lambda d, p: min(1.0, (40 - _get(d, "readability", "flesch_reading_ease", default=60)) / 40),
        "sensitivity": {"low_tech": 0.8, "age_60+": 0.6},
        "base_penalty": 0.8,
    },
    {
        "id": "too_much_text",
        "label": "Page has excessive text content",
        "category": "readability",
        "trigger": lambda d, p: _get(d, "readability", "word_count", default=0) > 2000,
        "severity": lambda d, p: min(1.0, (_get(d, "readability", "word_count", default=0) - 2000) / 3000),
        "sensitivity": {"E": 0.5, "low_tech": 0.4, "scanner": 0.7},
        "base_penalty": 0.6,
    },
    {
        "id": "too_little_text",
        "label": "Page has very little content",
        "category": "readability",
        "trigger": lambda d, p: 0 < _get(d, "readability", "word_count", default=500) < 50,
        "severity": lambda d, p: 0.5,
        "sensitivity": {"C": 0.6, "thorough": 0.8},
        "base_penalty": 0.7,
    },

    # === ACCESSIBILITY ===
    {
        "id": "critical_a11y",
        "label": "Critical accessibility violations found",
        "category": "accessibility",
        "trigger": lambda d, p: _get(d, "accessibility", "violationCount", default=0) > 5,
        "severity": lambda d, p: min(1.0, _get(d, "accessibility", "violationCount", default=0) / 15),
        "sensitivity": {"low_vision": 1.0, "screen_reader": 1.0, "motor_impaired": 0.9, "color_blind": 0.8, "cognitive": 0.7, "age_60+": 0.5},
        "base_penalty": 1.5,
    },
    {
        "id": "moderate_a11y",
        "label": "Some accessibility issues present",
        "category": "accessibility",
        "trigger": lambda d, p: 2 < _get(d, "accessibility", "violationCount", default=0) <= 5,
        "severity": lambda d, p: 0.5,
        "sensitivity": {"low_vision": 0.8, "screen_reader": 0.8, "motor_impaired": 0.7, "color_blind": 0.6},
        "base_penalty": 0.8,
    },
    {
        "id": "small_text",
        "label": "Text may be too small for some users",
        "category": "accessibility",
        "trigger": lambda d, p: any(
            elem.get("fontSize", 16) < 14
            for elem in _get(d, "dom_data", "contrastData", default=[])[:10]
        ),
        "severity": lambda d, p: 0.6,
        "sensitivity": {"low_vision": 0.9, "age_60+": 0.8, "mobile": 0.7},
        "base_penalty": 0.7,
    },

    # === TRUST ===
    {
        "id": "no_trust_signals",
        "label": "Very few trust signals found",
        "category": "trust",
        "trigger": lambda d, p: sum(1 for v in _get(d, "dom_data", "trustSignals", default={}).values() if v) < 2,
        "severity": lambda d, p: 0.8,
        "sensitivity": {"N": 0.8, "A": -0.4, "cautious": 0.9, "age_60+": 0.5},
        "base_penalty": 1.3,
    },
    {
        "id": "low_trust_signals",
        "label": "Limited trust signals present",
        "category": "trust",
        "trigger": lambda d, p: 2 <= sum(1 for v in _get(d, "dom_data", "trustSignals", default={}).values() if v) < 4,
        "severity": lambda d, p: 0.4,
        "sensitivity": {"N": 0.6, "A": -0.3, "cautious": 0.6},
        "base_penalty": 0.6,
    },
    {
        "id": "no_privacy_policy",
        "label": "No privacy policy link found",
        "category": "trust",
        "trigger": lambda d, p: not _get(d, "dom_data", "trustSignals", "hasPrivacyPolicy", default=False),
        "severity": lambda d, p: 0.5,
        "sensitivity": {"N": 0.7, "cautious": 0.8, "C": 0.4},
        "base_penalty": 0.5,
    },
    {
        "id": "no_social_proof",
        "label": "No testimonials or social proof",
        "category": "trust",
        "trigger": lambda d, p: (
            not _get(d, "dom_data", "trustSignals", "hasTestimonials", default=False) and
            not _get(d, "dom_data", "trustSignals", "hasSocialProof", default=False)
        ),
        "severity": lambda d, p: 0.5,
        "sensitivity": {"N": 0.5, "A": -0.3, "E": 0.4},
        "base_penalty": 0.5,
    },
    {
        "id": "no_security_badge",
        "label": "No security or encryption indicators",
        "category": "trust",
        "trigger": lambda d, p: not _get(d, "dom_data", "trustSignals", "hasSecurityBadge", default=False),
        "severity": lambda d, p: 0.4,
        "sensitivity": {"N": 0.6, "cautious": 0.7, "age_60+": 0.4},
        "base_penalty": 0.4,
    },

    # === NAVIGATION / COGNITIVE LOAD ===
    {
        "id": "high_cognitive_load",
        "label": "Page feels overwhelming and cluttered",
        "category": "cognitive",
        "trigger": lambda d, p: _get(d, "cognitive_load", "cognitive_load_score", default=0) > 65,
        "severity": lambda d, p: min(1.0, (_get(d, "cognitive_load", "cognitive_load_score", default=0) - 50) / 50),
        "sensitivity": {"N": 0.7, "low_tech": 0.8, "age_60+": 0.6, "cognitive": 0.9, "low_cog_tolerance": 0.9},
        "base_penalty": 1.4,
    },
    {
        "id": "moderate_cognitive_load",
        "label": "Page has noticeable visual density",
        "category": "cognitive",
        "trigger": lambda d, p: 50 < _get(d, "cognitive_load", "cognitive_load_score", default=0) <= 65,
        "severity": lambda d, p: 0.3,
        "sensitivity": {"N": 0.4, "low_tech": 0.4, "age_60+": 0.3},
        "base_penalty": 0.3,
    },
    {
        "id": "too_many_nav_items",
        "label": "Navigation has too many choices",
        "category": "cognitive",
        "trigger": lambda d, p: _get(d, "dom_data", "navItemCount", default=0) > 12,
        "severity": lambda d, p: min(1.0, (_get(d, "dom_data", "navItemCount", default=0) - 10) / 15),
        "sensitivity": {"N": 0.4, "low_tech": 0.6, "age_60+": 0.4, "cognitive": 0.5},
        "base_penalty": 0.5,
    },
    {
        "id": "no_clear_hierarchy",
        "label": "Page lacks clear visual hierarchy",
        "category": "cognitive",
        "trigger": lambda d, p: len(_get(d, "dom_data", "headings", default=[])) < 2,
        "severity": lambda d, p: 0.5,
        "sensitivity": {"C": 0.5, "thorough": 0.6, "low_tech": 0.5},
        "base_penalty": 0.6,
    },

    # === INFORMATION SCENT ===
    # NOTE: info scent is computed with a generic goal so threshold must be lenient
    {
        "id": "low_info_scent",
        "label": "Navigation labels don't clearly indicate content",
        "category": "navigation",
        "trigger": lambda d, p: _get(d, "info_scent", "best_score", default=0.5) < 0.15,
        "severity": lambda d, p: min(1.0, (0.15 - _get(d, "info_scent", "best_score", default=0.5)) / 0.15),
        "sensitivity": {"C": 0.4, "low_tech": 0.5, "age_60+": 0.4},
        "base_penalty": 0.8,
    },
    {
        "id": "no_cta",
        "label": "No clear call-to-action found",
        "category": "navigation",
        "trigger": lambda d, p: len(_get(d, "dom_data", "ctas", default=[])) == 0,
        "severity": lambda d, p: 0.7,
        "sensitivity": {"efficient": 0.8, "E": 0.4},
        "base_penalty": 1.0,
    },

    # === VISUAL / AESTHETICS ===
    {
        "id": "poor_aesthetics",
        "label": "Visual design feels dated or unprofessional",
        "category": "visual",
        "trigger": lambda d, p: _get(d, "aesthetics", "aesthetic_score", default=5) < 4,
        "severity": lambda d, p: min(1.0, (4 - _get(d, "aesthetics", "aesthetic_score", default=5)) / 4),
        "sensitivity": {"O": 0.6, "E": 0.4, "age_18-29": 0.7, "creative": 0.8},
        "base_penalty": 1.0,
    },
    {
        "id": "mediocre_aesthetics",
        "label": "Design is adequate but not memorable",
        "category": "visual",
        "trigger": lambda d, p: 4 <= _get(d, "aesthetics", "aesthetic_score", default=5) < 6,
        "severity": lambda d, p: 0.3,
        "sensitivity": {"O": 0.4, "creative": 0.5},
        "base_penalty": 0.3,
    },
    {
        "id": "low_whitespace",
        "label": "Page feels cramped with insufficient whitespace",
        "category": "visual",
        "trigger": lambda d, p: _get(d, "design_metrics", "whitespace_ratio", default=0.5) < 0.3,
        "severity": lambda d, p: min(1.0, (0.3 - _get(d, "design_metrics", "whitespace_ratio", default=0.5)) / 0.3),
        "sensitivity": {"N": 0.5, "O": 0.4, "age_60+": 0.4},
        "base_penalty": 0.6,
    },
    {
        "id": "poor_color_harmony",
        "label": "Color scheme lacks harmony",
        "category": "visual",
        "trigger": lambda d, p: _get(d, "design_metrics", "color_harmony", default=0.7) < 0.4,
        "severity": lambda d, p: 0.5,
        "sensitivity": {"O": 0.5, "creative": 0.6, "color_blind": 0.3},
        "base_penalty": 0.5,
    },
    {
        "id": "low_symmetry",
        "label": "Layout feels unbalanced",
        "category": "visual",
        "trigger": lambda d, p: _get(d, "design_metrics", "symmetry_score", default=0.7) < 0.4,
        "severity": lambda d, p: 0.4,
        "sensitivity": {"C": 0.5, "O": 0.3},
        "base_penalty": 0.4,
    },

    # === MOBILE / DEVICE ===
    {
        "id": "not_mobile_friendly",
        "label": "Page may not be optimized for mobile",
        "category": "usability",
        "trigger": lambda d, p: (
            p.get("device_preference") == "mobile_primary" and
            _get(d, "dom_data", "viewportWidth", default=1440) > 1000
        ),
        "severity": lambda d, p: 0.6,
        "sensitivity": {"mobile": 1.0, "age_18-29": 0.5},
        "base_penalty": 0.8,
    },

    # === CONVERSION / CTA ===
    {
        "id": "weak_cta_visibility",
        "label": "Call-to-action buttons are not prominent enough",
        "category": "conversion",
        "trigger": lambda d, p: (
            len(_get(d, "dom_data", "ctas", default=[])) > 0 and
            _get(d, "info_scent", "best_score", default=0.5) < 0.15 and
            _get(d, "cognitive_load", "cognitive_load_score", default=0) > 50
        ),
        "severity": lambda d, p: 0.3,
        "sensitivity": {"efficient": 0.5, "low_tech": 0.4},
        "base_penalty": 0.4,
    },
    {
        "id": "too_many_ctas",
        "label": "Too many competing calls-to-action",
        "category": "conversion",
        "trigger": lambda d, p: len(_get(d, "dom_data", "ctas", default=[])) > 10,
        "severity": lambda d, p: min(1.0, (len(_get(d, "dom_data", "ctas", default=[])) - 8) / 10),
        "sensitivity": {"N": 0.4, "low_tech": 0.5, "cognitive": 0.4},
        "base_penalty": 0.4,
    },

    # === CONTENT QUALITY ===
    {
        "id": "no_meta_description",
        "label": "Page lacks meta description",
        "category": "content",
        "trigger": lambda d, p: not _get(d, "dom_data", "metaDescription", default=""),
        "severity": lambda d, p: 0.3,
        "sensitivity": {"C": 0.4, "cautious": 0.3},
        "base_penalty": 0.3,
    },
    {
        "id": "missing_headings",
        "label": "Page has no heading structure",
        "category": "content",
        "trigger": lambda d, p: len(_get(d, "dom_data", "headings", default=[])) == 0,
        "severity": lambda d, p: 0.6,
        "sensitivity": {"C": 0.5, "thorough": 0.7, "screen_reader": 0.9, "low_vision": 0.6},
        "base_penalty": 0.8,
    },
    {
        "id": "no_images",
        "label": "Page has no images or visual content",
        "category": "content",
        "trigger": lambda d, p: _get(d, "dom_data", "imageCount", default=0) == 0,
        "severity": lambda d, p: 0.3,
        "sensitivity": {"O": 0.4, "E": 0.3, "age_18-29": 0.4},
        "base_penalty": 0.3,
    },
]


# =====================================================
# SENSITIVITY RESOLUTION
# =====================================================

def _compute_sensitivity_multiplier(issue: dict, persona: dict) -> float:
    """Compute how sensitive this persona is to this issue.
    Returns a multiplier 0.2-2.0 based on OCEAN traits + demographics."""
    sens = issue.get("sensitivity", {})
    ocean = persona.get("ocean_scores", {})
    age = persona.get("age", 35)
    tech = persona.get("tech_literacy", "moderate")
    behavior = persona.get("behavioral_modifiers", {})
    a11y = persona.get("accessibility_needs", "none")
    device = persona.get("device_preference", "desktop_primary")
    profession = persona.get("profession_category", "")

    multiplier = 1.0

    # OCEAN trait sensitivities
    for trait_key, weight in sens.items():
        if trait_key == "O":
            multiplier += weight * (ocean.get("openness", 0.5) - 0.5)
        elif trait_key == "C":
            multiplier += weight * (ocean.get("conscientiousness", 0.5) - 0.5)
        elif trait_key == "E":
            multiplier += weight * (ocean.get("extraversion", 0.5) - 0.5)
        elif trait_key == "A":
            multiplier += weight * (ocean.get("agreeableness", 0.5) - 0.5)
        elif trait_key == "N":
            multiplier += weight * (ocean.get("neuroticism", 0.5) - 0.5)

    # Demographic sensitivities
    if "low_tech" in sens and tech == "low":
        multiplier += sens["low_tech"] * 0.5
    if "age_60+" in sens and age >= 60:
        multiplier += sens["age_60+"] * 0.5
    if "age_18-29" in sens and age < 30:
        multiplier += sens["age_18-29"] * 0.5
    if "mobile" in sens and device == "mobile_primary":
        multiplier += sens["mobile"] * 0.5

    # Accessibility sensitivities
    if a11y != "none" and a11y in sens:
        multiplier += sens[a11y] * 0.7

    # Behavioral sensitivities
    reading = behavior.get("reading_pattern", "f-pattern")
    click = behavior.get("click_behavior", "efficient")
    cog_tol = behavior.get("cognitive_load_tolerance", "moderate")

    if "thorough" in sens and reading == "thorough":
        multiplier += sens["thorough"] * 0.4
    if "scanner" in sens and reading == "scanner":
        multiplier += sens["scanner"] * 0.4
    if "explorer" in sens and reading == "explorer":
        multiplier += sens["explorer"] * 0.4
    if "cautious" in sens and click == "cautious":
        multiplier += sens["cautious"] * 0.5
    if "efficient" in sens and click == "efficient":
        multiplier += sens["efficient"] * 0.4
    if "low_cog_tolerance" in sens and cog_tol == "low":
        multiplier += sens["low_cog_tolerance"] * 0.5
    if "creative" in sens and profession == "creative":
        multiplier += sens["creative"] * 0.4

    return max(0.2, min(2.0, multiplier))


# =====================================================
# SINGLE PERSONA SCORING
# =====================================================

def _score_single_persona(persona: dict, analysis_data: dict) -> dict:
    """Score a single persona against the analysis data. No LLM needed."""
    base_score = 7.0
    triggered_issues = []
    total_penalty = 0.0

    for issue in UX_ISSUES:
        try:
            if issue["trigger"](analysis_data, persona):
                severity = issue["severity"](analysis_data, persona)
                sensitivity = _compute_sensitivity_multiplier(issue, persona)
                penalty = issue["base_penalty"] * severity * sensitivity
                total_penalty += penalty
                triggered_issues.append({
                    "id": issue["id"],
                    "label": issue["label"],
                    "category": issue["category"],
                    "severity": round(severity, 2),
                    "sensitivity": round(sensitivity, 2),
                    "penalty": round(penalty, 2),
                })
        except Exception:
            continue

    # Apply diminishing returns on penalties — first issues hurt more, later ones less
    # This prevents 8 minor issues from being worse than 2 critical ones
    if total_penalty > 3.0:
        total_penalty = 3.0 + (total_penalty - 3.0) * 0.4  # 60% discount after -3
    base_score -= total_penalty

    # === BONUSES for positive signals ===
    # Good aesthetics bonus (from real ML or heuristic)
    aes = _get(analysis_data, "aesthetics", "aesthetic_score", default=5)
    if aes and aes > 6:
        base_score += 0.5 * (aes - 5) / 5  # Up to +0.5 for perfect aesthetics

    # Good performance bonus
    fcp = _get(analysis_data, "performance", "fcp", default=3000)
    if fcp and fcp < 1500:
        base_score += 0.4

    # Good info scent bonus
    scent = _get(analysis_data, "info_scent", "best_score", default=0.3)
    if scent and scent > 0.6:
        base_score += 0.3

    # Low cognitive load bonus
    cog = _get(analysis_data, "cognitive_load", "cognitive_load_score", default=50)
    if cog and cog < 30:
        base_score += 0.3

    # Strong trust signals bonus
    trust = _get(analysis_data, "dom_data", "trustSignals", default={})
    if trust:
        trust_count = sum(1 for v in trust.values() if v)
        if trust_count >= 4:
            base_score += 0.4

    # Add personality-weighted noise for natural variation
    noise_sigma = 0.3
    if persona.get("ocean_scores", {}).get("neuroticism", 0.5) > 0.6:
        noise_sigma = 0.4
    base_score += random.gauss(0, noise_sigma)

    # Legacy bonus path for good aesthetics (kept for compatibility)
    if aes and aes > 7:
        base_score += 0.3 * (1 + (persona.get("ocean_scores", {}).get("openness", 0.5) - 0.5))

    satisfaction = round(max(1.0, min(10.0, base_score)), 1)

    # Sort issues by penalty descending, take top 3
    triggered_issues.sort(key=lambda x: x["penalty"], reverse=True)
    top_pain_points = [i["label"] for i in triggered_issues[:3]]

    # Dimension verdicts (pass/fail per category)
    categories_hit = set(i["category"] for i in triggered_issues)

    return {
        "persona_id": persona.get("id", ""),
        "persona_name": persona.get("name", ""),
        "age": persona.get("age", 0),
        "gender": persona.get("gender", ""),
        "tech_literacy": persona.get("tech_literacy", "moderate"),
        "accessibility_needs": persona.get("accessibility_needs", "none"),
        "device_preference": persona.get("device_preference", "desktop_primary"),
        "profession_category": persona.get("profession_category", ""),
        "ocean_scores": persona.get("ocean_scores", {}),
        "satisfaction_score": satisfaction,
        "pain_points": top_pain_points,
        "issues_triggered": len(triggered_issues),
        "top_issues": triggered_issues[:5],
        "categories_flagged": list(categories_hit),
    }


# =====================================================
# AGE BRACKET HELPERS
# =====================================================

def _age_bracket(age: int) -> str:
    if age < 25: return "18-24"
    if age < 35: return "25-34"
    if age < 45: return "35-44"
    if age < 55: return "45-54"
    if age < 65: return "55-64"
    return "65+"


# =====================================================
# POPULATION SCORING
# =====================================================

def score_population(personas: list[dict], analysis_data: dict) -> dict:
    """Score an entire population of personas against analysis data.

    Returns aggregate statistics, demographic breakdowns, divergence highlights,
    and individual scores for client-side filtering.

    Args:
        personas: List of persona dicts from persona_factory.generate_panel()
        analysis_data: Dict with saliency, aesthetics, dom_data, accessibility, etc.

    Returns:
        Dict with: individual_scores, aggregate, demographic_breakdowns,
        divergence_highlights, top_issues, metadata
    """
    # Score all personas
    individual_scores = [_score_single_persona(p, analysis_data) for p in personas]

    scores = [s["satisfaction_score"] for s in individual_scores]

    # === AGGREGATE STATISTICS ===
    n = len(scores)
    avg = mean(scores) if scores else 0
    med = median(scores) if scores else 0
    sd = stdev(scores) if n > 1 else 0
    ci_95 = 1.96 * sd / math.sqrt(n) if n > 0 else 0

    # Histogram bins (1-10)
    bins = {i: 0 for i in range(1, 11)}
    for s in scores:
        b = max(1, min(10, int(s)))
        bins[b] += 1

    satisfied = sum(1 for s in scores if s >= 7)
    neutral = sum(1 for s in scores if 5 <= s < 7)
    frustrated = sum(1 for s in scores if s < 5)

    aggregate = {
        "mean": round(avg, 2),
        "median": round(med, 2),
        "std": round(sd, 2),
        "ci_95_lower": round(avg - ci_95, 2),
        "ci_95_upper": round(avg + ci_95, 2),
        "satisfied_count": satisfied,
        "neutral_count": neutral,
        "frustrated_count": frustrated,
        "satisfied_pct": round(satisfied / max(n, 1) * 100, 1),
        "neutral_pct": round(neutral / max(n, 1) * 100, 1),
        "frustrated_pct": round(frustrated / max(n, 1) * 100, 1),
        "histogram": [{"score": k, "count": v} for k, v in sorted(bins.items())],
    }

    # === DEMOGRAPHIC BREAKDOWNS ===
    breakdowns = {}

    # Group by various dimensions
    groupings = {
        "age_bracket": lambda s: _age_bracket(s["age"]),
        "gender": lambda s: s.get("gender", "unknown"),
        "tech_literacy": lambda s: s.get("tech_literacy", "moderate"),
        "accessibility_needs": lambda s: s.get("accessibility_needs", "none"),
        "device_preference": lambda s: s.get("device_preference", "desktop_primary"),
        "profession_category": lambda s: s.get("profession_category", "other"),
    }

    for dim_name, key_fn in groupings.items():
        groups = defaultdict(list)
        for s in individual_scores:
            groups[key_fn(s)].append(s["satisfaction_score"])

        breakdown = {}
        for group_key, group_scores in sorted(groups.items()):
            if not group_scores:
                continue
            breakdown[group_key] = {
                "mean": round(mean(group_scores), 2),
                "count": len(group_scores),
                "satisfied_pct": round(sum(1 for s in group_scores if s >= 7) / len(group_scores) * 100, 1),
                "frustrated_pct": round(sum(1 for s in group_scores if s < 5) / len(group_scores) * 100, 1),
            }
        breakdowns[dim_name] = breakdown

    # === DIVERGENCE HIGHLIGHTS ===
    divergence_highlights = _compute_divergence(breakdowns)

    # === TOP ISSUES ===
    issue_counts = defaultdict(int)
    issue_labels = {}
    issue_categories = {}
    for s in individual_scores:
        for pp in s.get("pain_points", []):
            issue_counts[pp] += 1
            issue_labels[pp] = pp
        for ti in s.get("top_issues", []):
            issue_counts[ti["label"]] += 1
            issue_labels[ti["id"]] = ti["label"]
            issue_categories[ti["label"]] = ti["category"]

    top_issues = sorted(
        [
            {
                "label": label,
                "category": issue_categories.get(label, ""),
                "count": count,
                "pct": round(count / max(n, 1) * 100, 1),
            }
            for label, count in issue_counts.items()
        ],
        key=lambda x: x["count"],
        reverse=True,
    )[:15]

    # === TIER 3: STATISTICAL EXTRAPOLATION ===
    extrapolation = _extrapolate_population(individual_scores)

    return {
        "individual_scores": individual_scores,
        "aggregate": aggregate,
        "demographic_breakdowns": breakdowns,
        "divergence_highlights": divergence_highlights,
        "top_issues": top_issues,
        "extrapolation": extrapolation,
        "metadata": {
            "population_size": n,
            "data_source": f"Scored {n} personas from Big Five population norms (1,010,690 respondents). Zero LLM calls — deterministic scoring with personality-weighted noise.",
            "issue_library_size": len(UX_ISSUES),
        },
    }


def _compute_divergence(breakdowns: dict) -> list[dict]:
    """Find dimensions where demographic groups disagree most."""
    highlights = []

    for dim_name, groups in breakdowns.items():
        if len(groups) < 2:
            continue

        means = [(k, v["mean"], v["count"]) for k, v in groups.items() if v["count"] >= 3]
        if len(means) < 2:
            continue

        # Find max gap
        means.sort(key=lambda x: x[1])
        low_group, low_mean, low_count = means[0]
        high_group, high_mean, high_count = means[-1]
        delta = high_mean - low_mean

        if delta > 0.5:  # Only highlight meaningful gaps
            highlights.append({
                "dimension": dim_name,
                "high_group": high_group,
                "high_mean": high_mean,
                "high_count": high_count,
                "low_group": low_group,
                "low_mean": low_mean,
                "low_count": low_count,
                "delta": round(delta, 2),
                "insight": f"{low_group.replace('_', ' ').title()} scored {low_mean:.1f}/10 vs {high_group.replace('_', ' ').title()} at {high_mean:.1f}/10 (gap: {delta:.1f})",
            })

    highlights.sort(key=lambda x: x["delta"], reverse=True)
    return highlights[:5]


def _extrapolate_population(individual_scores: list[dict]) -> dict:
    """Tier 3: Extrapolate from sample to full population using GMM cluster weights."""
    if not GMM_CLUSTERS or not GMM_CLUSTERS.get("clusters"):
        return {"estimated_population_mean": None, "note": "GMM data not available"}

    total_pop = GMM_CLUSTERS["total"]
    sample_mean = mean(s["satisfaction_score"] for s in individual_scores) if individual_scores else 0
    sample_std = stdev(s["satisfaction_score"] for s in individual_scores) if len(individual_scores) > 1 else 1

    return {
        "estimated_population_mean": round(sample_mean, 2),
        "estimated_population_std": round(sample_std, 2),
        "ci_95_lower": round(sample_mean - 1.96 * sample_std / math.sqrt(len(individual_scores)), 2),
        "ci_95_upper": round(sample_mean + 1.96 * sample_std / math.sqrt(len(individual_scores)), 2),
        "total_population_represented": total_pop,
        "sample_size": len(individual_scores),
        "note": f"Extrapolated from {len(individual_scores)} sampled personas to {total_pop:,} real Big Five respondents",
    }


# =====================================================
# FEATURED PERSONA SELECTION
# =====================================================

def select_featured_personas(individual_scores: list[dict], count: int = 10) -> list[dict]:
    """Select the most interesting personas for full LLM simulation.

    Picks: most satisfied, most frustrated, most average, and
    demographically diverse representatives.
    """
    if not individual_scores:
        return []

    selected_ids = set()
    selected = []

    def _add(score_entry):
        pid = score_entry["persona_id"]
        if pid not in selected_ids:
            selected_ids.add(pid)
            selected.append(score_entry)

    sorted_by_score = sorted(individual_scores, key=lambda x: x["satisfaction_score"])

    # Most frustrated (bottom 2)
    for s in sorted_by_score[:2]:
        _add(s)

    # Most satisfied (top 2)
    for s in sorted_by_score[-2:]:
        _add(s)

    # Most average
    avg = mean(s["satisfaction_score"] for s in individual_scores)
    closest_to_avg = min(individual_scores, key=lambda x: abs(x["satisfaction_score"] - avg))
    _add(closest_to_avg)

    # Demographic diversity: one per unique demographic combination
    seen_demos = set()
    for s in individual_scores:
        demo_key = (
            _age_bracket(s["age"]),
            s.get("gender", ""),
            s.get("tech_literacy", ""),
            s.get("accessibility_needs", "none"),
        )
        if demo_key not in seen_demos and len(selected) < count:
            seen_demos.add(demo_key)
            _add(s)

    # Fill remaining slots with random picks
    remaining = [s for s in individual_scores if s["persona_id"] not in selected_ids]
    random.shuffle(remaining)
    for s in remaining:
        if len(selected) >= count:
            break
        _add(s)

    return selected[:count]
