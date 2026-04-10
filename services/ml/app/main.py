"""
ML Analysis Service — FastAPI server that runs all CV/ML models.
Models loaded at startup, served via REST endpoints.

Components:
  1. UMSI++ (or fallback saliency) — UI attention heatmap
  2. LAION Aesthetic Predictor V2 — aesthetic quality score
  3. OpenCV design metrics — colorfulness, complexity, whitespace, symmetry
  4. PaddleOCR — text detection for font size verification
"""

import io
import base64
import logging
from contextlib import asynccontextmanager

import numpy as np
import torch
from PIL import Image
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.analyzers.design_metrics import analyze_design_metrics

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Global model references
saliency_model = None
aesthetics_scorer = None
ocr_engine = None


def load_saliency_model():
    """Load saliency prediction model.
    Tries UMSI++ first, falls back to a simple approach if unavailable."""
    # Try TranSalNet first (real saliency model trained on SALICON eye-tracking data)
    try:
        from app.models.transalnet_loader import load_transalnet
        model = load_transalnet()
        if model is not None:
            return {"model": model, "type": "transalnet"}
        logger.warning("TranSalNet weights not found, using fallback")
    except Exception as e:
        logger.warning(f"TranSalNet not available ({e})")

    # Fallback: timm ResNet50 features
    logger.warning("Using timm ResNet50 fallback for saliency")
    try:
        import timm
        backbone = timm.create_model("resnet50", pretrained=True, features_only=True)
        backbone.eval()
        logger.info("Fallback saliency (timm ResNet50 features) loaded")
        return {"model": backbone, "type": "timm_fallback"}
    except Exception as e2:
        logger.error(f"Fallback saliency also failed: {e2}")
        return None


def load_aesthetics():
    """Load LAION Aesthetic Predictor V2 (CLIP + trained MLP) or fallback to CLIP zero-shot."""
    import open_clip
    model, _, preprocess = open_clip.create_model_and_transforms("ViT-L-14", pretrained="openai")
    model.eval()
    tokenizer = open_clip.get_tokenizer("ViT-L-14")

    # Try to load LAION V2 MLP weights
    import os
    weights_path = os.environ.get(
        "AESTHETIC_WEIGHTS",
        os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../data/models/aesthetic_predictor_v2_linear.pth"))
    )

    mlp = None
    if os.path.exists(weights_path):
        try:
            import torch.nn as nn

            class AestheticMLP(nn.Module):
                def __init__(self):
                    super().__init__()
                    self.layers = nn.Sequential(
                        nn.Linear(768, 1024),
                        nn.Dropout(0.2),
                        nn.Linear(1024, 128),
                        nn.Dropout(0.2),
                        nn.Linear(128, 64),
                        nn.Dropout(0.1),
                        nn.Linear(64, 16),
                        nn.Linear(16, 1),
                    )
                def forward(self, x):
                    return self.layers(x)

            mlp = AestheticMLP()
            state = torch.load(weights_path, map_location="cpu", weights_only=True)
            mlp.load_state_dict(state)
            mlp.eval()
            logger.info(f"LAION Aesthetic V2 MLP loaded from {weights_path}")
        except Exception as e:
            logger.warning(f"LAION V2 MLP failed: {e}, using CLIP zero-shot fallback")
            mlp = None
    else:
        logger.warning(f"LAION V2 weights not found at {weights_path}, using CLIP zero-shot")

    logger.info(f"Aesthetic scorer loaded: {'LAION_V2' if mlp else 'CLIP_zero_shot'}")
    return {"model": model, "preprocess": preprocess, "tokenizer": tokenizer, "mlp": mlp, "type": "clip"}


def load_ocr():
    """Load PaddleOCR for text detection."""
    try:
        from paddleocr import PaddleOCR
        engine = PaddleOCR(use_angle_cls=True, lang='en', show_log=False)
        logger.info("PaddleOCR loaded")
        return engine
    except Exception as e:
        logger.warning(f"PaddleOCR failed to load: {e}")
        return None


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load all models at startup."""
    global saliency_model, aesthetics_scorer, ocr_engine
    logger.info("Loading ML models...")
    saliency_model = load_saliency_model()
    aesthetics_scorer = load_aesthetics()
    ocr_engine = load_ocr()
    logger.info("All models loaded.")
    yield
    logger.info("Shutting down ML service.")


app = FastAPI(title="Perception Lab ML Service", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


class AnalyzeRequest(BaseModel):
    image_base64: str  # Base64-encoded PNG screenshot


class SaliencyResponse(BaseModel):
    heatmap_base64: str  # Base64-encoded heatmap overlay image
    attention_regions: list[dict]  # Top attention areas with percentages
    cta_attention_pct: float | None  # % of attention on CTA area (if bbox provided)


class FullAnalysisResponse(BaseModel):
    saliency: dict | None
    aesthetics: dict | None
    design_metrics: dict | None
    text_detection: list[dict] | None


def decode_image(image_base64: str) -> bytes:
    """Decode base64 image to bytes."""
    return base64.b64decode(image_base64)


def generate_saliency_heatmap(image_bytes: bytes) -> dict:
    """Generate saliency heatmap from screenshot."""
    if saliency_model is None:
        return {"error": "Saliency model not loaded"}

    image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    original_size = image.size  # (W, H)

    # Resize to model input size
    input_size = (384, 288)  # W, H — standard for many saliency models
    resized = image.resize(input_size, Image.BILINEAR)

    # Convert to tensor
    img_array = np.array(resized).astype(np.float32) / 255.0
    img_tensor = torch.from_numpy(img_array).permute(2, 0, 1).unsqueeze(0)

    model_info = saliency_model
    if model_info["type"] == "transalnet":
        with torch.no_grad():
            saliency_map = model_info["model"](img_tensor)
            saliency_map = saliency_map.squeeze().cpu().numpy()
    elif model_info["type"] == "umsi++":
        with torch.no_grad():
            saliency_map = model_info["model"](img_tensor)
            saliency_map = saliency_map.squeeze().cpu().numpy()
    else:
        # Fallback: use timm feature extractor as saliency proxy
        with torch.no_grad():
            features = model_info["model"](img_tensor)
            # Use last feature map (deepest features)
            last_feat = features[-1]
            saliency_map = last_feat.mean(dim=1).squeeze().cpu().numpy()
            # Resize to input size
            import cv2 as cv
            saliency_map = cv.resize(saliency_map, (input_size[0], input_size[1]), interpolation=cv.INTER_LINEAR)

    # Normalize to 0-1
    saliency_map = (saliency_map - saliency_map.min()) / (saliency_map.max() - saliency_map.min() + 1e-8)

    # Apply Gaussian blur (mimics foveal vision)
    import cv2
    saliency_map = cv2.GaussianBlur(saliency_map.astype(np.float32), (19, 19), 0)
    saliency_map = (saliency_map - saliency_map.min()) / (saliency_map.max() - saliency_map.min() + 1e-8)

    # Resize back to original image dimensions
    saliency_resized = cv2.resize(saliency_map, original_size, interpolation=cv2.INTER_LINEAR)

    # Generate colored heatmap overlay
    heatmap_colored = cv2.applyColorMap((saliency_resized * 255).astype(np.uint8), cv2.COLORMAP_JET)
    original_cv = cv2.cvtColor(np.array(image), cv2.COLOR_RGB2BGR)

    # Resize heatmap to match original
    heatmap_colored = cv2.resize(heatmap_colored, original_size)

    # Blend heatmap with original (40% heatmap, 60% original)
    overlay = cv2.addWeighted(original_cv, 0.6, heatmap_colored, 0.4, 0)
    overlay_rgb = cv2.cvtColor(overlay, cv2.COLOR_BGR2RGB)

    # Encode overlay to base64
    overlay_pil = Image.fromarray(overlay_rgb)
    buf = io.BytesIO()
    overlay_pil.save(buf, format="PNG")
    heatmap_base64 = base64.b64encode(buf.getvalue()).decode()

    # Compute attention percentages for regions (divide into 3x3 grid)
    h, w = saliency_resized.shape
    grid_h, grid_w = h // 3, w // 3
    regions = []
    region_names = [
        "top-left", "top-center", "top-right",
        "middle-left", "middle-center", "middle-right",
        "bottom-left", "bottom-center", "bottom-right",
    ]
    total_attention = saliency_resized.sum()
    for i in range(3):
        for j in range(3):
            region = saliency_resized[i * grid_h:(i + 1) * grid_h, j * grid_w:(j + 1) * grid_w]
            pct = float(region.sum() / total_attention * 100)
            regions.append({
                "name": region_names[i * 3 + j],
                "attention_pct": round(pct, 1),
                "row": i,
                "col": j,
            })

    return {
        "heatmap_base64": heatmap_base64,
        "attention_regions": regions,
        "raw_saliency_stats": {
            "mean": round(float(saliency_resized.mean()), 4),
            "max": round(float(saliency_resized.max()), 4),
            "top_third_attention": round(float(saliency_resized[:h // 3, :].sum() / total_attention * 100), 1),
        },
    }


def run_text_detection(image_bytes: bytes) -> list[dict]:
    """Detect text regions using PaddleOCR."""
    if ocr_engine is None:
        return []

    image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    img_array = np.array(image)

    try:
        results = ocr_engine.ocr(img_array, cls=True)
        if not results or not results[0]:
            return []

        detections = []
        for line in results[0]:
            bbox, (text, confidence) = line[0], line[1]
            # Estimate font size from bbox height
            y_coords = [p[1] for p in bbox]
            height_px = max(y_coords) - min(y_coords)

            detections.append({
                "text": text,
                "confidence": round(confidence, 3),
                "bbox": {
                    "x": int(min(p[0] for p in bbox)),
                    "y": int(min(p[1] for p in bbox)),
                    "width": int(max(p[0] for p in bbox) - min(p[0] for p in bbox)),
                    "height": int(height_px),
                },
                "estimated_font_size_px": round(height_px * 0.75, 1),  # Rough px-to-pt conversion
            })

        return detections[:50]  # Limit to 50 detections
    except Exception as e:
        logger.error(f"OCR error: {e}")
        return []


@app.post("/analyze", response_model=FullAnalysisResponse)
async def analyze(req: AnalyzeRequest):
    """Run full ML analysis on a screenshot."""
    try:
        image_bytes = decode_image(req.image_base64)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid base64 image")

    # Run all analyses
    saliency_result = generate_saliency_heatmap(image_bytes)

    aesthetics_result = None
    if aesthetics_scorer and aesthetics_scorer.get("type") == "clip":
        try:
            from PIL import Image as PILImage
            import open_clip

            img = PILImage.open(io.BytesIO(image_bytes)).convert("RGB")
            img_tensor = aesthetics_scorer["preprocess"](img).unsqueeze(0)

            positive_texts = [
                "a beautiful, well-designed website",
                "a clean, professional web page layout",
                "a modern, visually appealing user interface",
            ]
            negative_texts = [
                "an ugly, poorly designed website",
                "a cluttered, amateur web page",
                "an outdated, confusing user interface",
            ]

            tokenizer = aesthetics_scorer["tokenizer"]
            model = aesthetics_scorer["model"]

            with torch.no_grad():
                img_emb = model.encode_image(img_tensor)
                img_emb = img_emb / img_emb.norm(dim=-1, keepdim=True)

                mlp = aesthetics_scorer.get("mlp")
                if mlp is not None:
                    # LAION V2 trained MLP — more accurate
                    raw_score = mlp(img_emb.float().squeeze()).item()
                    method = "LAION_V2_MLP"
                else:
                    # CLIP zero-shot fallback
                    pos_tokens = tokenizer(positive_texts)
                    neg_tokens = tokenizer(negative_texts)
                    pos_emb = model.encode_text(pos_tokens).mean(dim=0, keepdim=True)
                    neg_emb = model.encode_text(neg_tokens).mean(dim=0, keepdim=True)
                    pos_emb = pos_emb / pos_emb.norm(dim=-1, keepdim=True)
                    neg_emb = neg_emb / neg_emb.norm(dim=-1, keepdim=True)
                    pos_sim = torch.cosine_similarity(img_emb, pos_emb).item()
                    neg_sim = torch.cosine_similarity(img_emb, neg_emb).item()
                    raw_score = (pos_sim - neg_sim + 0.5) * 10
                    method = "CLIP_zero_shot"

            raw_score = max(1.0, min(10.0, raw_score))
            normalized = (raw_score - 1.0) / 9.0 * 100.0

            aesthetics_result = {
                "aesthetic_score": round(raw_score, 2),
                "normalized_score": round(normalized, 1),
                "method": method,
                "grade": "A+" if normalized >= 90 else "A" if normalized >= 80 else "B+" if normalized >= 70 else "B" if normalized >= 60 else "C+" if normalized >= 50 else "C" if normalized >= 40 else "D" if normalized >= 30 else "F",
            }
        except Exception as e:
            logger.error(f"Aesthetics error: {e}")
            aesthetics_result = {"error": str(e)}

    design_result = None
    try:
        design_result = analyze_design_metrics(image_bytes)
    except Exception as e:
        logger.error(f"Design metrics error: {e}")
        design_result = {"error": str(e)}

    text_result = run_text_detection(image_bytes)

    return FullAnalysisResponse(
        saliency=saliency_result,
        aesthetics=aesthetics_result,
        design_metrics=design_result,
        text_detection=text_result,
    )


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "ml",
        "models": {
            "saliency": saliency_model["type"] if saliency_model else "not loaded",
            "aesthetics": "loaded" if aesthetics_scorer else "not loaded",
            "ocr": "loaded" if ocr_engine else "not loaded",
        },
    }
