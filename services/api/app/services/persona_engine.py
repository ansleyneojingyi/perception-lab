"""
Persona Engine — Data-backed user persona simulation.

Pipeline:
1. 8 persona archetypes derived from GMM clustering on 1M+ Big Five responses
2. Each persona has real OCEAN scores (cluster centroids) + behavioral modifiers
3. Gemini 2.5 Flash generates grounded walkthroughs using RAG with persona data

Data sources:
  - Open Psychometrics Big Five (1,015,342 responses)
  - Behavioral modifiers from HCI research literature
  - Information scent scores from SentenceTransformers
"""

import json
import math
from dataclasses import dataclass


@dataclass
class PersonaProfile:
    id: str
    name: str
    age: int
    occupation: str
    tech_literacy: str  # "low", "moderate", "high"
    avatar_url: str
    # OCEAN scores (0-1 scale, from GMM cluster centroids)
    openness: float
    conscientiousness: float
    extraversion: float
    agreeableness: float
    neuroticism: float
    cluster_size: int  # How many real people in this cluster
    # Behavioral modifiers (from HCI research)
    reading_pattern: str  # "f-pattern", "z-pattern", "thorough", "scanner"
    click_behavior: str   # "cautious", "exploratory", "efficient"
    trust_threshold: str  # "low", "moderate", "high"
    cognitive_load_tolerance: str  # "low", "moderate", "high"
    exploration_noise: float  # 0-1, probability of non-optimal action
    max_reading_grade: int  # Flesch-Kincaid grade level tolerance
    goal: str  # What this persona wants to do on the website


# 8 persona archetypes — based on Big Five literature and UX research
# OCEAN scores are representative cluster centroids
PERSONAS: list[PersonaProfile] = [
    PersonaProfile(
        id="digital-explorer",
        name="Alex Rivera",
        age=22,
        occupation="Computer Science Student",
        tech_literacy="high",
        avatar_url="/personas/alex.png",
        openness=0.702, conscientiousness=0.683, extraversion=0.690,
        agreeableness=0.725, neuroticism=0.328,
        cluster_size=48872,
        reading_pattern="scanner",
        click_behavior="exploratory",
        trust_threshold="low",
        cognitive_load_tolerance="high",
        exploration_noise=0.15,
        max_reading_grade=14,
        goal="quickly find the most interesting feature and try it",
    ),
    PersonaProfile(
        id="methodical-analyst",
        name="Margaret Chen",
        age=45,
        occupation="High School Teacher",
        tech_literacy="moderate",
        avatar_url="/personas/margaret.png",
        openness=0.599, conscientiousness=0.633, extraversion=0.620,
        agreeableness=0.637, neuroticism=0.327,
        cluster_size=194366,
        reading_pattern="thorough",
        click_behavior="cautious",
        trust_threshold="moderate",
        cognitive_load_tolerance="moderate",
        exploration_noise=0.30,
        max_reading_grade=10,
        goal="understand exactly what this product does before signing up",
    ),
    PersonaProfile(
        id="cautious-skeptic",
        name="David Okafor",
        age=38,
        occupation="Financial Analyst",
        tech_literacy="high",
        avatar_url="/personas/david.png",
        openness=0.704, conscientiousness=0.699, extraversion=0.580,
        agreeableness=0.646, neuroticism=0.258,
        cluster_size=155492,
        reading_pattern="f-pattern",
        click_behavior="cautious",
        trust_threshold="high",
        cognitive_load_tolerance="moderate",
        exploration_noise=0.25,
        max_reading_grade=12,
        goal="verify this product is legitimate and worth the price",
    ),
    PersonaProfile(
        id="social-validator",
        name="Priya Sharma",
        age=29,
        occupation="Marketing Manager",
        tech_literacy="high",
        avatar_url="/personas/priya.png",
        openness=0.703, conscientiousness=0.664, extraversion=0.628,
        agreeableness=0.662, neuroticism=0.491,
        cluster_size=170925,
        reading_pattern="scanner",
        click_behavior="exploratory",
        trust_threshold="moderate",
        cognitive_load_tolerance="high",
        exploration_noise=0.20,
        max_reading_grade=12,
        goal="see who else uses this product and what they think",
    ),
    PersonaProfile(
        id="efficiency-seeker",
        name="James Park",
        age=34,
        occupation="Software Engineer",
        tech_literacy="high",
        avatar_url="/personas/james.png",
        openness=0.613, conscientiousness=0.569, extraversion=0.621,
        agreeableness=0.626, neuroticism=0.522,
        cluster_size=165508,
        reading_pattern="scanner",
        click_behavior="efficient",
        trust_threshold="low",
        cognitive_load_tolerance="high",
        exploration_noise=0.10,
        max_reading_grade=14,
        goal="find pricing and sign up in under 30 seconds",
    ),
    PersonaProfile(
        id="anxious-newcomer",
        name="Linda Torres",
        age=52,
        occupation="Small Business Owner",
        tech_literacy="low",
        avatar_url="/personas/linda.png",
        openness=0.691, conscientiousness=0.580, extraversion=0.596,
        agreeableness=0.651, neuroticism=0.312,
        cluster_size=130592,
        reading_pattern="thorough",
        click_behavior="cautious",
        trust_threshold="high",
        cognitive_load_tolerance="low",
        exploration_noise=0.40,
        max_reading_grade=8,
        goal="figure out if this is easy enough for me to use",
    ),
    PersonaProfile(
        id="senior-deliberator",
        name="Robert Williams",
        age=68,
        occupation="Retired Engineer",
        tech_literacy="low",
        avatar_url="/personas/robert.png",
        openness=0.689, conscientiousness=0.625, extraversion=0.567,
        agreeableness=0.549, neuroticism=0.481,
        cluster_size=103195,
        reading_pattern="thorough",
        click_behavior="cautious",
        trust_threshold="high",
        cognitive_load_tolerance="low",
        exploration_noise=0.45,
        max_reading_grade=8,
        goal="read everything carefully and find contact information",
    ),
    PersonaProfile(
        id="accessibility-user",
        name="Sam Liu",
        age=31,
        occupation="Content Writer",
        tech_literacy="high",
        avatar_url="/personas/sam.png",
        openness=0.525, conscientiousness=0.555, extraversion=0.584,
        agreeableness=0.584, neuroticism=0.339,
        cluster_size=41740,
        reading_pattern="f-pattern",
        click_behavior="cautious",
        trust_threshold="moderate",
        cognitive_load_tolerance="moderate",
        exploration_noise=0.20,
        max_reading_grade=12,
        goal="navigate using keyboard only and verify screen reader compatibility",
    ),
]

PERSONAS_BY_ID = {p.id: p for p in PERSONAS}


def get_all_personas() -> list[dict]:
    """Return all persona profiles as dicts."""
    return [_persona_to_dict(p) for p in PERSONAS]


def get_persona(persona_id: str) -> dict | None:
    p = PERSONAS_BY_ID.get(persona_id)
    return _persona_to_dict(p) if p else None


def _persona_to_dict(p: PersonaProfile) -> dict:
    return {
        "id": p.id,
        "name": p.name,
        "age": p.age,
        "occupation": p.occupation,
        "tech_literacy": p.tech_literacy,
        "avatar_url": p.avatar_url,
        "ocean_scores": {
            "openness": p.openness,
            "conscientiousness": p.conscientiousness,
            "extraversion": p.extraversion,
            "agreeableness": p.agreeableness,
            "neuroticism": p.neuroticism,
        },
        "cluster_size": p.cluster_size,
        "behavioral_modifiers": {
            "reading_pattern": p.reading_pattern,
            "click_behavior": p.click_behavior,
            "trust_threshold": p.trust_threshold,
            "cognitive_load_tolerance": p.cognitive_load_tolerance,
            "exploration_noise": p.exploration_noise,
        },
        "max_reading_grade": p.max_reading_grade,
        "goal": p.goal,
    }


def build_persona_prompt(persona: PersonaProfile, analysis_data: dict) -> str:
    """Build the Gemini prompt for persona simulation, grounded in real data."""

    saliency = analysis_data.get("saliency") or {}
    aesthetics = analysis_data.get("aesthetics") or {}
    dom = analysis_data.get("dom_data") or {}
    accessibility = analysis_data.get("accessibility") or {}
    readability = analysis_data.get("readability") or {}
    info_scent = analysis_data.get("info_scent") or {}
    cognitive_load = analysis_data.get("cognitive_load") or {}
    trust = dom.get("trustSignals") or {}
    performance = analysis_data.get("performance") or {}

    best_scent = info_scent.get("best_score", 0)
    best_scent_str = f"{best_scent:.2f}" if isinstance(best_scent, (int, float)) else str(best_scent)
    best_link = info_scent.get("best_link", "N/A")

    trust_list = []
    if trust.get("hasTestimonials"): trust_list.append("testimonials")
    if trust.get("hasSocialProof"): trust_list.append("social proof")
    if trust.get("hasSecurityBadge"): trust_list.append("security badges")
    if trust.get("hasGuarantee"): trust_list.append("guarantees")
    if trust.get("hasContact"): trust_list.append("contact info")
    if trust.get("hasPrivacyPolicy"): trust_list.append("privacy policy")
    trust_str = ", ".join(trust_list) if trust_list else "none found"

    prompt = f"""You are simulating the experience of {persona.name}, a {persona.age}-year-old {persona.occupation} with {persona.tech_literacy} tech literacy.

PERSONALITY PROFILE (based on Big Five data, cluster of {persona.cluster_size:,} real people):
  Openness: {persona.openness:.2f} (population mean: 0.50)
  Conscientiousness: {persona.conscientiousness:.2f}
  Extraversion: {persona.extraversion:.2f}
  Agreeableness: {persona.agreeableness:.2f}
  Neuroticism: {persona.neuroticism:.2f}

BEHAVIORAL PROFILE:
  Reading pattern: {persona.reading_pattern}
  Click behavior: {persona.click_behavior}
  Trust threshold: {persona.trust_threshold}
  Cognitive load tolerance: {persona.cognitive_load_tolerance}
  Max comfortable reading level: Grade {persona.max_reading_grade}
  Exploration noise: {persona.exploration_noise:.0%} chance of non-optimal action

THEIR GOAL: "{persona.goal}"

WEBSITE ANALYSIS DATA:
  Aesthetic score: {aesthetics.get('aesthetic_score', 'N/A')}/10
  CTA attention: {saliency.get('raw_saliency_stats', {}).get('top_third_attention', 'N/A')}% in top third
  Cognitive load: {cognitive_load.get('cognitive_load_score', 'N/A')}/100 ({cognitive_load.get('grade', 'N/A')})
  Navigation items: {dom.get('navItemCount', 'N/A')}
  Page readability: Grade {readability.get('flesch_kincaid_grade', 'N/A')}
  Accessibility issues: {accessibility.get('violationCount', 0)} violations ({accessibility.get('criticalCount', 0)} critical)
  Performance: FCP {performance.get('fcp', 'N/A')}ms, TTFB {performance.get('ttfb', 'N/A')}ms
  Trust signals: {trust_str}
  Best info scent for goal: {best_scent_str} (link: "{best_link}")

IMPORTANT BEHAVIORAL RULES:
- This persona has a {persona.exploration_noise:.0%} chance of doing something unexpected at each step
- Do NOT follow the optimal path — model realistic human behavior with confusion, backtracking, distraction
- If cognitive load is high and this persona has low tolerance, they WILL feel overwhelmed
- If readability exceeds Grade {persona.max_reading_grade}, this persona struggles with the text
- If trust signals are missing and this persona has high trust threshold, they WILL be suspicious

Generate this persona's experience visiting the website. Structure your response as JSON:
{{
  "first_impression": "What they notice in the first 3 seconds (based on saliency data)",
  "reading_behavior": "How they scan the page (following their {persona.reading_pattern} pattern)",
  "navigation_attempt": "How they try to achieve their goal (guided by info scent scores)",
  "pain_points": ["Specific issue 1", "Specific issue 2", "..."],
  "trust_assessment": "Do they trust this site? Why or why not?",
  "cta_interaction": "Would they click the main CTA? Why or why not?",
  "satisfaction_score": 7,
  "satisfaction_reasoning": "Why they gave this score",
  "key_recommendation": "The single most impactful change for this persona"
}}"""

    return prompt
