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

    return f"""You are a world-class UX designer and frontend engineer. You are shown a screenshot of a website and must redesign it to be dramatically better.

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
YOUR TASK: Generate a PRODUCTION-QUALITY HTML redesign.
═══════════════════════════════════════════════════════

Design principles to follow (non-negotiable):

1. **Visual Hierarchy**: ONE clear H1 (hero headline, 48-64px). Subheadings must be visibly smaller. Body text 16-18px. Use font-weight contrast: 700 for headings, 400-500 for body.

2. **Whitespace**: Generous padding (64-96px vertical section padding). Don't cram. Breathing room between elements (24-48px gaps).

3. **Color Palette**: Use the detected brand color ({primary_color}) as primary. Limit to 3-4 colors max: 1 primary, 1 neutral (gray), 1 accent, white. Use color purposefully (primary for CTAs, neutrals for text).

4. **Typography**: Use system fonts for speed: `-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`. Line-height 1.5-1.7 for body, 1.1-1.2 for headings. Max-width 65ch for readable paragraphs.

5. **CTAs**: ONE primary CTA per section. Make it large (16-18px text, 16-24px padding), high-contrast (primary color background, white text), with clear action verbs. Optional secondary ghost/outline button.

6. **Layout**: Use modern CSS Grid and Flexbox. Hero section with headline + subheadline + CTA + hero image/visual. Feature sections with 3-column grids. Trust section with logos/testimonials. Footer with links.

7. **Structure Required Sections**:
   - <header> with nav (logo + 4-5 nav items + CTA)
   - <main> containing:
     - Hero section (headline, subheadline, primary CTA, supporting visual)
     - Features/value props (3-column grid with icons + titles + descriptions)
     - Social proof section (testimonials, logos, or stats)
     - Secondary CTA section
   - <footer> with link columns and copyright

8. **Responsive**: Use CSS Grid with minmax for auto-responsive, media query at 768px for mobile stacking.

9. **Polish Details**:
   - Subtle box-shadows on cards: `0 1px 3px rgba(0,0,0,0.05)`, hover: `0 10px 25px rgba(0,0,0,0.1)`
   - Rounded corners: 8-16px for cards/buttons
   - Smooth hover transitions (200ms)
   - Accessible contrast (WCAG AA minimum)

10. **Content Preservation**: Use REAL text from the original site (headings, descriptions, CTA labels). Don't replace with lorem ipsum. Keep the brand's purpose and voice.

OUTPUT FORMAT:
- Start with `<!DOCTYPE html>` and end with `</html>`
- All CSS in one `<style>` tag in the <head>
- NO external resources (no Google Fonts, no CDN, no images from URLs — use SVG icons or CSS gradients)
- NO markdown fences, NO explanations, NO comments outside code
- Target length: 3000-6000 characters of rich, well-designed HTML

This will be rendered in an iframe and compared side-by-side with the broken original. Make it MEMORABLY better.

Generate the complete HTML now:"""


async def generate_redesign(
    screenshot_bytes: bytes,
    analysis_data: dict,
    issues: list[dict],
    url: str,
) -> Optional[dict]:
    """Generate an AI-powered redesign with multi-provider fallback."""
    prompt = build_redesign_prompt(analysis_data, issues, url)

    # Try Gemini first
    result = await _generate_with_gemini(prompt, screenshot_bytes)
    if result:
        return result

    # Fall back to Groq Llama 4 Scout (vision)
    logger.info("Gemini failed, trying Groq fallback")
    result = await _generate_with_groq(prompt, screenshot_bytes)
    if result:
        return result

    # Fall back to OpenRouter vision model
    logger.info("Groq failed, trying OpenRouter fallback")
    result = await _generate_with_openrouter(prompt, screenshot_bytes)
    if result:
        return result

    logger.error("All redesign providers failed")
    return None


async def _generate_with_gemini(prompt: str, screenshot_bytes: bytes) -> Optional[dict]:
    try:
        from google import genai
        from google.genai import types
        import os

        client = genai.Client(api_key=os.environ.get("GEMINI_API_KEY", ""))
        contents = []
        if screenshot_bytes:
            contents.append(types.Part.from_bytes(data=screenshot_bytes, mime_type="image/jpeg"))
        contents.append(prompt)

        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=contents,
            config={"temperature": 0.7, "max_output_tokens": 12288},
        )
        html = _clean_html_output(response.text or "")
        if html and len(html) > 500 and "<!DOCTYPE" in html.upper():
            return {"html": html, "metadata": {"model": "gemini-2.5-flash", "length_chars": len(html)}}
    except Exception as e:
        logger.warning(f"Gemini redesign failed: {e}")
    return None


async def _generate_with_groq(prompt: str, screenshot_bytes: bytes) -> Optional[dict]:
    try:
        import os, httpx, base64 as b64
        groq_key = os.environ.get("GROQ_API_KEY", "")
        if not groq_key:
            return None

        user_content = []
        if screenshot_bytes:
            img_b64 = b64.b64encode(screenshot_bytes).decode()
            user_content.append({"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{img_b64}"}})
        user_content.append({"type": "text", "text": prompt})

        async with httpx.AsyncClient(timeout=120) as client:
            response = await client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={"Authorization": f"Bearer {groq_key}", "Content-Type": "application/json"},
                json={
                    "model": "meta-llama/llama-4-scout-17b-16e-instruct",
                    "messages": [
                        {"role": "system", "content": "You are an expert UX designer and frontend engineer. Output only complete HTML files."},
                        {"role": "user", "content": user_content},
                    ],
                    "temperature": 0.8,
                    "max_completion_tokens": 8000,
                },
            )
            response.raise_for_status()
            data = response.json()
            raw = data["choices"][0]["message"]["content"]
            html = _clean_html_output(raw)
            if html and len(html) > 500 and "<!DOCTYPE" in html.upper():
                return {"html": html, "metadata": {"model": "llama-4-scout", "length_chars": len(html)}}
    except Exception as e:
        logger.warning(f"Groq redesign failed: {e}")
    return None


async def _generate_with_openrouter(prompt: str, screenshot_bytes: bytes) -> Optional[dict]:
    try:
        import os, httpx, base64 as b64
        or_key = os.environ.get("OPENROUTER_API_KEY", "")
        if not or_key:
            return None

        user_content = []
        if screenshot_bytes:
            img_b64 = b64.b64encode(screenshot_bytes).decode()
            user_content.append({"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{img_b64}"}})
        user_content.append({"type": "text", "text": prompt})

        async with httpx.AsyncClient(timeout=120) as client:
            response = await client.post(
                "https://openrouter.ai/api/v1/chat/completions",
                headers={"Authorization": f"Bearer {or_key}", "Content-Type": "application/json"},
                json={
                    "model": "google/gemini-2.0-flash-exp:free",
                    "messages": [
                        {"role": "system", "content": "You are an expert UX designer. Output only complete HTML files."},
                        {"role": "user", "content": user_content},
                    ],
                    "temperature": 0.7,
                    "max_tokens": 8192,
                },
            )
            response.raise_for_status()
            data = response.json()
            raw = data["choices"][0]["message"]["content"]
            html = _clean_html_output(raw)
            if html and len(html) > 500 and "<!DOCTYPE" in html.upper():
                return {"html": html, "metadata": {"model": "llama-3.2-11b-vision", "length_chars": len(html)}}
    except Exception as e:
        logger.warning(f"OpenRouter redesign failed: {e}")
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
