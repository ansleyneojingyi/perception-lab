"""
Design metrics extractor using OpenCV.
Based on Reinecke et al. (CHI 2013) validated metrics:
  - Colorfulness (Hasler & Süsstrunk, 2003)
  - Visual complexity (edge density + compression ratio)
  - Whitespace ratio
  - Symmetry score
  - Color harmony (hue clustering)
  - Element density (contour detection)
"""

import cv2
import numpy as np
import os
import tempfile
from sklearn.cluster import KMeans


def analyze_design_metrics(image_bytes: bytes) -> dict:
    """Compute all design metrics from a screenshot image."""
    nparr = np.frombuffer(image_bytes, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Could not decode image")

    img_rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    img_gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    h, w = img.shape[:2]

    # Save temp file for compression ratio
    tmp = tempfile.NamedTemporaryFile(suffix=".png", delete=False)
    tmp.write(image_bytes)
    tmp.close()

    try:
        colorfulness = _colorfulness(img_rgb)
        complexity = _visual_complexity(img_gray, tmp.name)
        whitespace = _whitespace_ratio(img_gray)
        symmetry = _symmetry_score(img_gray)
        color_harmony = _color_harmony(img_rgb)
        edge_density = _edge_density(img_gray)
        element_count = _element_density(img_gray)
        vertical_symmetry = _vertical_symmetry_score(img_gray)
        grid_alignment = _grid_alignment_score(img_gray)

        # Calista-research-informed web aesthetics score (0-10)
        # Based on which visual features predict human aesthetic ratings:
        # - Moderate complexity is best (inverted-U curve)
        # - Higher symmetry = better
        # - Moderate colorfulness is best (not too bland, not too garish)
        # - More whitespace = cleaner = better (up to a point)
        # - Better color harmony = better
        web_aes_score = _compute_web_aesthetics_score(
            colorfulness, complexity, whitespace, symmetry,
            color_harmony, edge_density, element_count, grid_alignment
        )

        metrics = {
            "colorfulness": colorfulness,
            "visual_complexity": complexity,
            "whitespace_ratio": whitespace,
            "symmetry_score": symmetry,
            "vertical_symmetry": vertical_symmetry,
            "grid_alignment": grid_alignment,
            "dominant_colors": _dominant_colors(img_rgb, k=5),
            "color_harmony_score": color_harmony,
            "edge_density": edge_density,
            "element_count_estimate": element_count,
            "web_aesthetics_score": web_aes_score,
            "image_dimensions": {"width": w, "height": h},
        }
    finally:
        os.unlink(tmp.name)

    return metrics


def _colorfulness(img: np.ndarray) -> float:
    """Hasler & Süsstrunk (2003) colorfulness metric.
    Higher value = more colorful. Typical range: 0-100+."""
    R, G, B = img[:, :, 0].astype(float), img[:, :, 1].astype(float), img[:, :, 2].astype(float)
    rg = np.absolute(R - G)
    yb = np.absolute(0.5 * (R + G) - B)
    sigma_rg, mu_rg = np.std(rg), np.mean(rg)
    sigma_yb, mu_yb = np.std(yb), np.mean(yb)
    sigma = np.sqrt(sigma_rg**2 + sigma_yb**2)
    mu = np.sqrt(mu_rg**2 + mu_yb**2)
    return round(float(sigma + 0.3 * mu), 2)


def _visual_complexity(gray: np.ndarray, image_path: str) -> float:
    """Combination of edge density + JPEG compression ratio.
    Based on Reinecke et al. (2013) — these two metrics are the strongest
    predictors of perceived visual complexity."""
    edges = cv2.Canny(gray, 50, 150)
    edge_density = float(np.sum(edges > 0) / edges.size)

    original_size = os.path.getsize(image_path)
    _, compressed = cv2.imencode('.jpg', gray, [cv2.IMWRITE_JPEG_QUALITY, 10])
    compressed_size = len(compressed)
    compression_ratio = original_size / max(compressed_size, 1)

    # Normalize to 0-100 scale
    score = min(100, (edge_density * 300 + compression_ratio * 5))
    return round(score, 2)


def _whitespace_ratio(gray: np.ndarray) -> float:
    """Estimate whitespace as near-white pixels.
    Optimal range for web design: 40-60% (NN/g research)."""
    white_pixels = int(np.sum(gray > 240))
    total_pixels = gray.size
    return round(white_pixels / total_pixels, 4)


def _symmetry_score(gray: np.ndarray) -> float:
    """Compare left and right halves. 1.0 = perfectly symmetric."""
    h, w = gray.shape
    half_w = w // 2
    left = gray[:, :half_w]
    right = cv2.flip(gray[:, half_w:half_w * 2], 1)
    min_w = min(left.shape[1], right.shape[1])
    left, right = left[:, :min_w], right[:, :min_w]
    diff = float(np.mean(np.abs(left.astype(float) - right.astype(float))))
    return round(max(0.0, 1.0 - diff / 128.0), 4)


def _dominant_colors(img: np.ndarray, k: int = 5) -> list[dict]:
    """K-means clustering for dominant color extraction."""
    pixels = img.reshape(-1, 3).astype(float)
    sample_size = min(10000, len(pixels))
    sample_idx = np.random.choice(len(pixels), sample_size, replace=False)
    sample = pixels[sample_idx]

    kmeans = KMeans(n_clusters=k, n_init=3, max_iter=100, random_state=42)
    kmeans.fit(sample)
    colors = kmeans.cluster_centers_.astype(int).tolist()
    counts = np.bincount(kmeans.labels_)
    proportions = (counts / counts.sum()).tolist()

    result = [
        {"rgb": c, "hex": "#{:02x}{:02x}{:02x}".format(*c), "proportion": round(p, 4)}
        for c, p in sorted(zip(colors, proportions), key=lambda x: -x[1])
    ]
    return result


def _color_harmony(img: np.ndarray) -> float:
    """Score based on hue distribution. 2-3 dominant hues = harmonious."""
    hsv = cv2.cvtColor(img, cv2.COLOR_RGB2HSV)
    hues = hsv[:, :, 0].flatten()
    saturated_mask = hsv[:, :, 1].flatten() > 30
    hues = hues[saturated_mask]

    if len(hues) < 100:
        return 80.0  # Mostly grayscale = harmonious by default

    hue_hist = np.histogram(hues, bins=12, range=(0, 180))[0]
    active_hues = int(np.sum(hue_hist > len(hues) * 0.05))

    if active_hues <= 2:
        return 90.0
    elif active_hues <= 3:
        return 80.0
    elif active_hues <= 5:
        return 60.0
    else:
        return 35.0


def _edge_density(gray: np.ndarray) -> float:
    """Proportion of edge pixels. Higher = more visual complexity."""
    edges = cv2.Canny(gray, 100, 200)
    return round(float(np.sum(edges > 0) / edges.size), 6)


def _element_density(gray: np.ndarray) -> int:
    """Estimate number of distinct UI elements via contour detection."""
    _, binary = cv2.threshold(gray, 200, 255, cv2.THRESH_BINARY_INV)
    contours, _ = cv2.findContours(binary, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    significant = [c for c in contours if cv2.contourArea(c) > 100]
    return len(significant)


def _vertical_symmetry_score(gray: np.ndarray) -> float:
    """Compare top and bottom halves for vertical balance."""
    h, w = gray.shape
    half_h = h // 2
    top = gray[:half_h, :]
    bottom = cv2.flip(gray[half_h:half_h * 2, :], 0)
    min_h = min(top.shape[0], bottom.shape[0])
    top, bottom = top[:min_h, :], bottom[:min_h, :]
    diff = float(np.mean(np.abs(top.astype(float) - bottom.astype(float))))
    return round(max(0.0, 1.0 - diff / 128.0), 4)


def _grid_alignment_score(gray: np.ndarray) -> float:
    """Detect grid alignment — well-designed sites have elements aligned to columns.
    Uses edge detection to find vertical and horizontal lines."""
    edges = cv2.Canny(gray, 50, 150)
    h, w = edges.shape

    # Detect horizontal and vertical edges using morphological operations
    h_kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (40, 1))
    v_kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (1, 40))
    h_lines = cv2.morphologyEx(edges, cv2.MORPH_OPEN, h_kernel)
    v_lines = cv2.morphologyEx(edges, cv2.MORPH_OPEN, v_kernel)

    # More structured lines = better grid alignment
    h_ratio = float(np.sum(h_lines > 0)) / max(1, float(np.sum(edges > 0)))
    v_ratio = float(np.sum(v_lines > 0)) / max(1, float(np.sum(edges > 0)))

    # Structured sites have 15-40% of their edges as clean lines
    alignment = min(1.0, (h_ratio + v_ratio) * 2.5)
    return round(alignment, 4)


def _compute_web_aesthetics_score(
    colorfulness: float, complexity: float, whitespace: float,
    symmetry: float, color_harmony: float, edge_density: float,
    element_count: int, grid_alignment: float
) -> float:
    """Compute a web-specific aesthetics score (1-10) using Calista/Reinecke research.

    Based on findings from:
    - Reinecke et al. (2013): colorfulness + complexity explain ~50% of aesthetic variance
    - Tuch et al. (2012): moderate complexity + high prototypicality = best
    - Calista (2023): complexity, text area, colorfulness are top predictors
    - NN/g: 40-60% whitespace is optimal for web
    """
    score = 5.0  # Start at average

    # Colorfulness: moderate is best (inverted-U, peak ~30-70)
    # Very low colorfulness = boring/text-only site
    if 30 <= colorfulness <= 70:
        score += 0.8
    elif 20 <= colorfulness <= 90:
        score += 0.3
    elif colorfulness < 15:
        score -= 1.0  # Near-monochrome = poor web design
    elif colorfulness > 120:
        score -= 0.8

    # Complexity: moderate is best (inverted-U)
    if 20 <= complexity <= 45:
        score += 0.8
    elif 10 <= complexity <= 60:
        score += 0.2
    elif complexity > 80:
        score -= 1.0

    # Whitespace: 35-60% is optimal for web (NN/g)
    # Too much whitespace (>75%) usually means sparse/empty content, not clean design
    if 0.35 <= whitespace <= 0.60:
        score += 0.8
    elif 0.25 <= whitespace <= 0.70:
        score += 0.2
    elif whitespace > 0.75:
        score -= 0.5  # Too sparse — content desert
    elif whitespace < 0.15:
        score -= 0.8  # Too cramped

    # Symmetry: helps but doesn't make a design good on its own
    score += (symmetry - 0.5) * 0.8

    # Color harmony: penalize "harmonious because monochrome"
    if color_harmony > 80 and colorfulness < 20:
        score -= 0.3  # Monochrome isn't a design achievement
    else:
        score += (color_harmony - 50) / 50 * 0.6

    # Grid alignment: higher = more structured layout
    score += grid_alignment * 0.4

    # Element density: moderate is best, too many = cluttered
    if 30 <= element_count <= 150:
        score += 0.3
    elif element_count > 400:
        score -= 0.8  # Very cluttered
    elif element_count > 250:
        score -= 0.3

    return round(max(1.0, min(10.0, score)), 2)
