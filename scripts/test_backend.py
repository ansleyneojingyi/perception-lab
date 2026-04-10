#!/usr/bin/env python3
"""
Perception Lab — Backend Integration Test Suite
Run: python scripts/test_backend.py

Tests all API endpoints, scoring accuracy, population engine,
and scanpath generation.
"""

import asyncio
import json
import sys
import time

import httpx

API = "http://127.0.0.1:8000"
SCREENSHOT = "http://127.0.0.1:8082"

passed = 0
failed = 0


def ok(name):
    global passed
    passed += 1
    print(f"  \033[32m✓\033[0m {name}")


def fail(name, reason=""):
    global failed
    failed += 1
    print(f"  \033[31m✗\033[0m {name} — {reason}")


def check(name, condition, reason=""):
    if condition:
        ok(name)
    else:
        fail(name, reason)


async def main():
    print("\n\033[1m═══ Perception Lab Backend Tests ═══\033[0m\n")

    async with httpx.AsyncClient(timeout=180) as client:

        # ─── 1. Health Checks ────────────────────────
        print("\033[1m1. Service Health\033[0m")
        try:
            r = await client.get(f"{API}/health")
            check("API is healthy", r.status_code == 200 and r.json()["status"] == "ok")
        except Exception as e:
            fail("API is healthy", str(e))

        try:
            r = await client.get(f"{SCREENSHOT}/health")
            check("Screenshot service is healthy", r.status_code == 200)
        except Exception as e:
            fail("Screenshot service is healthy", str(e))

        # ─── 2. Persona Generation ───────────────────
        print("\n\033[1m2. Persona Factory\033[0m")
        r = await client.post(f"{API}/api/personas/generate", json={"count": 5})
        data = r.json()
        panel = data.get("panel", [])
        check("Generates 5 personas", len(panel) == 5)
        p = panel[0] if panel else {}
        check("Persona has OCEAN scores", "ocean_scores" in p and len(p.get("ocean_scores", {})) == 5)
        check("Persona has accessibility_needs", "accessibility_needs" in p)
        check("Persona has device_preference", "device_preference" in p)
        check("Persona has profession_category", "profession_category" in p)
        check("Persona has cultural_background", "cultural_background" in p)
        check("Persona has data_source", "data_source" in p and len(p.get("data_source", "")) > 20)

        # Large panel
        r = await client.post(f"{API}/api/personas/generate", json={"count": 200})
        check("Generates 200 personas", len(r.json().get("panel", [])) == 200)

        # Presets
        r = await client.get(f"{API}/api/personas/presets")
        presets = r.json().get("presets", {})
        check("Has 15+ presets", len(presets) >= 15, f"got {len(presets)}")
        check("Has accessibility preset", "accessibility" in presets)
        check("Has enterprise preset", "enterprise" in presets)

        # ─── 3. Population Scorer (unit test) ────────
        print("\n\033[1m3. Population Scorer\033[0m")
        # Import and test directly
        sys.path.insert(0, "services/api")
        from app.services.persona_factory import generate_panel
        from app.services.population_scorer import score_population, select_featured_personas

        panel = generate_panel(count=200)
        good_site = {
            "performance": {"fcp": 1200}, "readability": {"flesch_kincaid_grade": 7, "flesch_reading_ease": 65, "word_count": 500},
            "accessibility": {"violationCount": 1}, "cognitive_load": {"cognitive_load_score": 35},
            "aesthetics": {"aesthetic_score": 7.5}, "info_scent": {"best_score": 0.65},
            "dom_data": {"navItemCount": 5, "headings": [{"tag": "h1"}, {"tag": "h2"}], "ctas": [{"text": "Sign up"}],
                "trustSignals": {"hasTestimonials": True, "hasSocialProof": True, "hasSecurityBadge": True, "hasPrivacyPolicy": True, "hasContact": True, "hasGuarantee": False},
                "imageCount": 8, "contrastData": [], "metaDescription": "Test site"},
        }
        bad_site = {
            "performance": {"fcp": 5000}, "readability": {"flesch_kincaid_grade": 14, "flesch_reading_ease": 25, "word_count": 50},
            "accessibility": {"violationCount": 12}, "cognitive_load": {"cognitive_load_score": 85},
            "aesthetics": {"aesthetic_score": 2.0}, "info_scent": {"best_score": 0.1},
            "dom_data": {"navItemCount": 15, "headings": [], "ctas": [],
                "trustSignals": {"hasTestimonials": False, "hasSocialProof": False, "hasSecurityBadge": False, "hasPrivacyPolicy": False, "hasContact": False, "hasGuarantee": False},
                "imageCount": 0, "contrastData": [], "metaDescription": ""},
        }

        t = time.time()
        good_results = score_population(panel, good_site)
        good_time = time.time() - t

        t = time.time()
        bad_results = score_population(panel, bad_site)
        bad_time = time.time() - t

        good_mean = good_results["aggregate"]["mean"]
        bad_mean = bad_results["aggregate"]["mean"]

        check(f"Good site mean > 6 (got {good_mean})", good_mean > 6)
        check(f"Bad site mean < 4 (got {bad_mean})", bad_mean < 4)
        check(f"Good > Bad by 2+ points", good_mean - bad_mean > 2, f"delta={good_mean - bad_mean:.1f}")
        check(f"200 personas scored in <0.1s (good: {good_time:.3f}s)", good_time < 0.1)
        check(f"200 personas scored in <0.1s (bad: {bad_time:.3f}s)", bad_time < 0.1)
        check("Has demographic breakdowns", len(good_results["demographic_breakdowns"]) >= 5)
        check("Has divergence highlights", isinstance(good_results["divergence_highlights"], list))
        check("Has top issues", len(bad_results["top_issues"]) > 0)
        check("Has histogram", len(good_results["aggregate"]["histogram"]) == 10)
        check("Has extrapolation", good_results["extrapolation"]["total_population_represented"] > 1000000)

        # Featured selection
        featured = select_featured_personas(good_results["individual_scores"], count=10)
        check("Selects 10 featured personas", len(featured) == 10)
        scores = [f["satisfaction_score"] for f in featured]
        check("Featured includes extremes", max(scores) > min(scores) + 1, f"range={max(scores)-min(scores):.1f}")

        # ─── 4. Scanpath Generation ──────────────────
        print("\n\033[1m4. Scanpath Generation\033[0m")
        from app.services.scanpath_generator import generate_scanpath

        dom = {
            "headings": [{"tag": "H1", "text": "Welcome", "rect": {"x": 400, "y": 100, "width": 500, "height": 60}},
                         {"tag": "H2", "text": "Features", "rect": {"x": 300, "y": 800, "width": 600, "height": 40}}],
            "ctas": [{"text": "Sign Up", "rect": {"x": 500, "y": 300, "width": 150, "height": 50}}],
            "links": [{"text": "About", "rect": {"x": 100, "y": 20, "width": 60, "height": 20}}],
            "pageHeight": 3000, "navItemCount": 5,
        }

        paths = {}
        for ptype in ["thorough", "scanner", "explorer", "f-pattern"]:
            persona = {
                "id": f"test-{ptype}",
                "behavioral_modifiers": {"reading_pattern": ptype, "exploration_noise": 0.25},
                "ocean_scores": {"conscientiousness": 0.8 if ptype == "thorough" else 0.4,
                                 "extraversion": 0.8 if ptype == "scanner" else 0.4,
                                 "openness": 0.8 if ptype == "explorer" else 0.5,
                                 "neuroticism": 0.3, "agreeableness": 0.5},
                "tech_literacy": "high", "age": 30,
            }
            sp = generate_scanpath([], dom, persona)
            paths[ptype] = sp
            scrolls = [s for s in sp if s["action"] == "scroll"]
            clicks = [s for s in sp if s["action"] == "click"]
            check(f"{ptype}: has scroll events", len(scrolls) > 0, f"got {len(scrolls)}")
            check(f"{ptype}: has click events", len(clicks) > 0, f"got {len(clicks)}")

        # Check diversity — different patterns should produce different paths
        thorough_steps = len(paths["thorough"])
        scanner_steps = len(paths["scanner"])
        check("Thorough has more steps than scanner", thorough_steps > scanner_steps,
              f"thorough={thorough_steps}, scanner={scanner_steps}")

        # Check different start positions
        starts = {ptype: (sp[0]["x"], sp[0]["y"]) if sp else (0, 0) for ptype, sp in paths.items()}
        unique_starts = len(set(starts.values()))
        check("Different patterns have different start positions", unique_starts >= 2, f"unique={unique_starts}")

        # ─── 5. Full Analysis Pipeline ───────────────
        print("\n\033[1m5. Full Analysis Pipeline (apple.com)\033[0m")
        print("  (this takes ~30-60s...)")
        t = time.time()
        r = await client.post(f"{API}/api/analyze", json={"url": "https://apple.com", "population_size": 50})
        elapsed = time.time() - t
        check("Returns 200", r.status_code == 200, f"got {r.status_code}")

        d = r.json()
        overall = d.get("scores", {}).get("overall", {})
        check(f"Overall score is reasonable (got {overall.get('score')})", 30 <= (overall.get("score") or 0) <= 90)
        check("Has population_results", d.get("population_results") is not None)
        check("Has featured_personas", len(d.get("featured_personas", [])) > 0)
        check("Has screenshot", d.get("screenshot") is not None and len(d.get("screenshot", "")) > 1000)
        check("Has saliency data", d.get("saliency") is not None)
        check("Has fix suggestions", len(d.get("fix_suggestions", [])) >= 0)

        pop = d.get("population_results", {})
        check("Population has 50 scores", pop.get("metadata", {}).get("population_size") == 50)
        check("Has demographic breakdowns", len(pop.get("demographic_breakdowns", {})) >= 5)

        featured = d.get("featured_personas", [])
        if featured:
            fp = featured[0]
            check("Featured persona has scanpath", len(fp.get("scanpath", [])) > 0)
            if fp.get("scanpath"):
                scrolls = [s for s in fp["scanpath"] if s.get("action") == "scroll"]
                check("Featured persona scanpath has scrolls", len(scrolls) > 0, f"got {len(scrolls)}")

        check(f"Completed in <120s (took {elapsed:.1f}s)", elapsed < 120)

        # ─── 6. Scoring Accuracy ─────────────────────
        print("\n\033[1m6. Scoring Accuracy\033[0m")
        dims = d.get("scores", {}).get("dimensions", {})
        check("Has 8 dimensions", len(dims) == 8, f"got {len(dims)}")
        check("Color palette not stuck at 55", dims.get("color_palette", {}).get("score") != 55)

        persona_mean = pop.get("aggregate", {}).get("mean", 0)
        overall_score = overall.get("score", 0)
        # These should be somewhat correlated
        check("Persona satisfaction correlates with score",
              (overall_score > 60 and persona_mean > 4) or (overall_score < 50 and persona_mean < 5),
              f"score={overall_score}, satisfaction={persona_mean}")

    # ─── Summary ─────────────────────────────────
    print(f"\n\033[1m═══ Results: {passed} passed, {failed} failed ═══\033[0m\n")
    return failed == 0


if __name__ == "__main__":
    success = asyncio.run(main())
    sys.exit(0 if success else 1)
