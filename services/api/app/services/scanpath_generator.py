"""
Scanpath Generator — Generates realistic cursor/gaze paths from saliency maps + persona profiles.

Approach:
  1. Extract fixation points from saliency peaks (top-N attention regions)
  2. Order them by reading pattern (F-pattern, Z-pattern, scanner, etc.)
  3. Add persona-specific noise (exploration, speed, jitter)
  4. Output as a sequence of (x, y, duration_ms, action) for animation

Based on:
  - Information Foraging Theory (SNIF-ACT) for navigation decisions
  - Saliency peak extraction from TranSalNet output
  - UEyes reading patterns (F-pattern, Z-pattern, layer-cake)
  - Persona behavioral modifiers (OCEAN → reading speed, exploration noise)

NOT hardcoded — derived from saliency data + behavioral models.
"""

import random
import math
import numpy as np
from typing import Optional


def generate_scanpath(
    saliency_regions: list[dict],
    dom_data: dict,
    persona: dict,
    image_width: int = 1440,
    image_height: int = 900,
) -> list[dict]:
    """
    Generate a realistic cursor scanpath for a persona viewing a webpage.

    Args:
        saliency_regions: 3x3 grid of attention percentages from ML service
        dom_data: DOM data including headings, CTAs, links
        persona: Persona dict with behavioral_modifiers and ocean_scores
        image_width/height: Screenshot dimensions

    Returns:
        List of {x, y, duration_ms, action, element} dictionaries
    """
    # Seed random per persona for reproducible but diverse paths
    persona_id = persona.get("id", str(id(persona)))
    random.seed(hash(persona_id) % (2**31))

    behavior = persona.get("behavioral_modifiers", {})
    ocean = persona.get("ocean_scores", {})
    pattern = behavior.get("reading_pattern", "f-pattern")
    noise = behavior.get("exploration_noise", 0.2)
    tech = persona.get("tech_literacy", "moderate")
    age = persona.get("age", 35)

    # Base speed: older/lower-tech = slower movements
    base_speed = 1.0
    if age > 60: base_speed = 0.6
    elif age > 50: base_speed = 0.75
    elif age < 25: base_speed = 1.3
    if tech == "low": base_speed *= 0.7
    elif tech == "high": base_speed *= 1.2

    # Max fixation points scaled by persona type
    C = ocean.get("conscientiousness", 0.5)
    E = ocean.get("extraversion", 0.5)
    if pattern == "thorough" or C > 0.7:
        max_fixations = 30
    elif pattern == "scanner" or E > 0.7:
        max_fixations = 12
    else:
        max_fixations = 20

    # 1. Extract fixation candidates from saliency + DOM elements
    fixation_points = _extract_fixation_points(saliency_regions, dom_data, image_width, image_height)

    # 2. Order by reading pattern
    ordered = _order_by_pattern(fixation_points, pattern, image_width, image_height)

    # 3. Add persona noise and timing
    scanpath = _add_behavior(ordered, noise, base_speed, pattern, ocean, max_fixations, image_height)

    # 4. Add scroll-through behavior for long pages
    page_height = dom_data.get("pageHeight", image_height)
    if page_height > 1000:
        scanpath = _add_page_scrolling(scanpath, page_height, pattern, ocean, base_speed, noise, image_width)

    # Reset random seed
    random.seed()

    return scanpath


def _extract_fixation_points(
    saliency_regions: list[dict],
    dom_data: dict,
    w: int,
    h: int,
) -> list[dict]:
    """Extract candidate fixation points from saliency + DOM elements."""
    points = []

    # From saliency: center of each high-attention region
    cell_w, cell_h = w // 3, h // 3
    for region in saliency_regions:
        if region.get("attention_pct", 0) > 8:  # Above average attention
            row, col = region.get("row", 0), region.get("col", 0)
            cx = col * cell_w + cell_w // 2
            cy = row * cell_h + cell_h // 2
            points.append({
                "x": cx, "y": cy,
                "weight": region["attention_pct"],
                "element": f"region-{region.get('name', '')}",
                "type": "saliency",
            })

    # From DOM: all headings
    for heading in dom_data.get("headings", []):
        rect = heading.get("rect", {})
        if rect.get("x") is not None and rect.get("y") is not None:
            points.append({
                "x": int(rect["x"] + rect.get("width", 200) / 2),
                "y": int(rect["y"] + rect.get("height", 30) / 2),
                "weight": 18 if heading.get("tag") == "H1" else 12 if heading.get("tag") == "H2" else 8,
                "element": heading.get("text", "heading")[:40],
                "type": "heading",
            })

    # From DOM: all CTAs
    for cta in dom_data.get("ctas", []):
        rect = cta.get("rect", {})
        if rect.get("x") is not None and rect.get("y") is not None:
            points.append({
                "x": int(rect["x"] + rect.get("width", 100) / 2),
                "y": int(rect["y"] + rect.get("height", 40) / 2),
                "weight": 14,
                "element": cta.get("text", "CTA")[:30],
                "type": "cta",
            })

    # From DOM: navigation links (top area) + content links (below fold)
    for link in dom_data.get("links", [])[:20]:
        rect = link.get("rect", {})
        if rect.get("x") is not None and rect.get("y") is not None:
            is_nav = rect.get("y", 0) < 100
            points.append({
                "x": int(rect["x"] + 40),
                "y": int(rect["y"] + 10),
                "weight": 5 if is_nav else 6,
                "element": link.get("text", "link")[:20],
                "type": "nav" if is_nav else "link",
            })

    # Deduplicate close points (within 50px)
    deduped = []
    for p in points:
        too_close = False
        for existing in deduped:
            dist = math.sqrt((p["x"] - existing["x"])**2 + (p["y"] - existing["y"])**2)
            if dist < 50:
                too_close = True
                if p["weight"] > existing["weight"]:
                    existing.update(p)
                break
        if not too_close:
            deduped.append(p)

    return deduped


def _order_by_pattern(
    points: list[dict],
    pattern: str,
    w: int,
    h: int,
) -> list[dict]:
    """Order fixation points by reading pattern."""

    if pattern == "f-pattern":
        # F-pattern: top-left → top-right → mid-left → mid-right → down-left
        return sorted(points, key=lambda p: (
            p["y"] // (h // 4),  # Horizontal stripe priority
            p["x"] if (p["y"] < h // 3) else w - p["x"],  # Top: L→R, middle: favor left
        ))

    elif pattern == "z-pattern":
        # Z: top-left → top-right → mid-center → bottom-left → bottom-right
        def z_score(p):
            row = p["y"] / h
            if row < 0.33:
                return p["x"] / w  # Top: left to right
            elif row < 0.66:
                return 1 + (1 - p["x"] / w)  # Middle: right to left
            else:
                return 2 + p["x"] / w  # Bottom: left to right
        return sorted(points, key=z_score)

    elif pattern == "scanner":
        # Scanners jump to highest-weight elements first
        return sorted(points, key=lambda p: -p["weight"])

    elif pattern == "thorough":
        # Top-to-bottom, left-to-right (sequential reading)
        return sorted(points, key=lambda p: (p["y"], p["x"]))

    elif pattern == "explorer":
        # Random order (exploring)
        shuffled = list(points)
        random.shuffle(shuffled)
        return shuffled

    else:
        # Default: by weight
        return sorted(points, key=lambda p: -p["weight"])


def _add_behavior(
    points: list[dict],
    noise: float,
    speed: float,
    pattern: str,
    ocean: dict,
    max_fixations: int = 20,
    page_height: int = 900,
) -> list[dict]:
    """Add persona-specific timing, jitter, and actions to ordered fixation points."""
    scanpath = []
    N = ocean.get("neuroticism", 0.5)
    E = ocean.get("extraversion", 0.5)
    C = ocean.get("conscientiousness", 0.5)
    O = ocean.get("openness", 0.5)

    if not points:
        return []

    # Vary start position by reading pattern
    if pattern == "f-pattern":
        prev_x, prev_y = 100 + random.randint(0, 80), 40 + random.randint(0, 30)
    elif pattern == "z-pattern":
        prev_x, prev_y = 50 + random.randint(0, 50), 40 + random.randint(0, 20)
    elif pattern == "scanner":
        # Start at highest-weight element
        best = max(points, key=lambda p: p["weight"])
        prev_x, prev_y = best["x"], best["y"]
    elif pattern == "explorer":
        prev_x = random.randint(100, 1300)
        prev_y = random.randint(30, 200)
    else:
        prev_x, prev_y = 400 + random.randint(0, 200), 50

    current_scroll = 0
    viewport_height = 900

    for i, point in enumerate(points[:max_fixations]):
        x = point["x"]
        y = point["y"]

        # Add scroll if point is below current viewport
        if y - current_scroll > viewport_height - 100 and y > viewport_height * 0.7:
            scroll_amount = min(500, int((y - current_scroll - viewport_height * 0.4)))
            if scroll_amount > 50:
                # Scroll speed varies: extraverts scroll fast, neurotic = slower
                scroll_time = max(300, int(600 * (1 - (E - 0.5) * 0.4) * (1 + (N - 0.5) * 0.3)))
                scanpath.append({
                    "x": prev_x + random.randint(-30, 30), "y": prev_y,
                    "duration_ms": 100,
                    "action": "scroll",
                    "element": "page",
                    "move_time_ms": scroll_time,
                    "scroll_amount": scroll_amount,
                })
                current_scroll += scroll_amount

        # Add jitter based on noise parameter
        jitter_x = random.gauss(0, 25 * noise)
        jitter_y = random.gauss(0, 18 * noise)
        x = max(10, min(1430, int(x + jitter_x)))
        y = max(10, int(y + jitter_y))

        # Distance from previous point → affects movement time
        dist = math.sqrt((x - prev_x)**2 + (y - current_scroll - prev_y)**2)
        move_time = max(80, int(dist * 0.5 / speed))

        # Fixation duration based on element type and personality
        base_duration = {
            "heading": 700,
            "cta": 900,
            "saliency": 450,
            "nav": 300,
            "link": 350,
        }.get(point.get("type", "saliency"), 400)

        # Conscientious = longer, extraverts = faster, open = more variable
        duration = int(base_duration * (1 + (C - 0.5) * 0.6) * (1 - (E - 0.5) * 0.3))
        duration += random.randint(-int(duration * 0.15), int(duration * 0.15))  # Natural variation
        duration = max(150, min(2500, duration))

        # Determine action — varies by personality
        action = "look"
        if point["type"] == "cta":
            if N < 0.5 and i > 2:
                action = "click"
            elif N >= 0.5 and i > 5:
                action = "click"  # Anxious users click later
            else:
                action = "hover"
        elif point["type"] == "nav" and random.random() < (0.4 if E > 0.6 else 0.15):
            action = "hover"
        elif point["type"] == "link" and random.random() < (0.3 if O > 0.6 else 0.1):
            action = "click"

        # Random exploration detour
        if random.random() < noise and i > 1:
            detour_x = max(10, min(1430, x + random.randint(-250, 250)))
            detour_y = max(10, y + random.randint(-150, 150))
            scanpath.append({
                "x": detour_x, "y": detour_y,
                "duration_ms": 150 + random.randint(0, 200),
                "action": "glance",
                "element": "exploration",
                "move_time_ms": int(move_time * 0.4),
            })

        scanpath.append({
            "x": x, "y": y,
            "duration_ms": duration,
            "action": action,
            "element": point.get("element", ""),
            "type": point.get("type", ""),
            "move_time_ms": move_time,
        })

        prev_x, prev_y = x, y

    return scanpath


def _add_page_scrolling(
    scanpath: list[dict],
    page_height: int,
    pattern: str,
    ocean: dict,
    speed: float,
    noise: float,
    image_width: int,
) -> list[dict]:
    """Add scroll-through behavior for long pages.

    Even if DOM elements are all near the top, personas should scroll down
    to explore the page. How far they scroll depends on personality:
    - Thorough/high-C: scroll through 80-100% of page
    - Scanner/high-E: scroll through 30-50% quickly
    - Explorer/high-O: scroll erratically, skip sections
    """
    C = ocean.get("conscientiousness", 0.5)
    E = ocean.get("extraversion", 0.5)
    O = ocean.get("openness", 0.5)
    N = ocean.get("neuroticism", 0.5)

    viewport = 900

    # How much of the page this persona explores
    if pattern == "thorough" or C > 0.65:
        explore_pct = 0.7 + random.random() * 0.3  # 70-100%
    elif pattern == "scanner" or E > 0.65:
        explore_pct = 0.25 + random.random() * 0.25  # 25-50%
    elif pattern == "explorer":
        explore_pct = 0.4 + random.random() * 0.4  # 40-80%
    else:
        explore_pct = 0.35 + random.random() * 0.3  # 35-65%

    max_scroll = int(page_height * explore_pct)
    scroll_per_step = 300 + random.randint(0, 300)  # 300-600px per scroll

    # Number of scroll events
    num_scrolls = max(1, max_scroll // scroll_per_step)

    # Insert scrolls evenly through the scanpath
    result = list(scanpath)
    current_scroll = 0

    for i in range(num_scrolls):
        scroll_amount = min(scroll_per_step, max_scroll - current_scroll)
        if scroll_amount <= 0:
            break

        # Scroll speed: extraverts scroll fast, neurotic/elderly slower
        scroll_time = max(300, int(500 * (1 / speed) * (1 + (N - 0.5) * 0.3)))

        # Insert position — distribute scrolls through the scanpath
        insert_at = min(len(result), int((i + 1) / (num_scrolls + 1) * len(result)))

        # Look at a point in the middle of the viewport after scrolling
        look_x = image_width // 2 + random.randint(-200, 200)
        look_y = current_scroll + viewport // 2 + random.randint(-100, 100)

        result.insert(insert_at, {
            "x": look_x, "y": look_y,
            "duration_ms": 100,
            "action": "scroll",
            "element": "page",
            "move_time_ms": scroll_time,
            "scroll_amount": scroll_amount,
        })

        # After scrolling, look around the new area
        for _ in range(random.randint(1, 3)):
            gaze_x = random.randint(100, image_width - 100)
            gaze_y = current_scroll + scroll_amount + random.randint(100, viewport - 100)
            gaze_duration = 300 + random.randint(0, 400)
            result.insert(insert_at + 1, {
                "x": gaze_x, "y": gaze_y,
                "duration_ms": gaze_duration,
                "action": "look",
                "element": f"section at {current_scroll + scroll_amount}px",
                "move_time_ms": 200 + random.randint(0, 200),
            })

        current_scroll += scroll_amount

    return result
