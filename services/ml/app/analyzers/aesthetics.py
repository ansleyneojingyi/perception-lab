"""
Aesthetic quality scoring using LAION Aesthetic Predictor V2.
Architecture: CLIP ViT-L/14 image embedding → linear layer → aesthetic score (1-10).
Trained on AVA (250K images) + SAC + LAION-Logos datasets.

Source: https://github.com/christophschuhmann/improved-aesthetic-predictor
"""

import torch
import torch.nn as nn
import numpy as np
from PIL import Image
import io
import open_clip


class AestheticPredictor(nn.Module):
    """Simple MLP on top of CLIP embeddings for aesthetic scoring."""

    def __init__(self, input_size: int = 768):
        super().__init__()
        self.layers = nn.Sequential(
            nn.Linear(input_size, 1024),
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


class AestheticsScorer:
    """Score website screenshots for aesthetic quality."""

    def __init__(self, model_path: str = None, device: str = "cpu"):
        self.device = device

        # Load CLIP ViT-L/14 for image embeddings
        self.clip_model, _, self.preprocess = open_clip.create_model_and_transforms(
            "ViT-L-14", pretrained="openai"
        )
        self.clip_model.eval().to(device)

        # Load aesthetic predictor MLP
        self.aesthetic_model = AestheticPredictor(input_size=768)
        if model_path and torch.cuda.is_available():
            state_dict = torch.load(model_path, map_location=device)
            self.aesthetic_model.load_state_dict(state_dict)
        elif model_path:
            state_dict = torch.load(model_path, map_location="cpu")
            self.aesthetic_model.load_state_dict(state_dict)
        self.aesthetic_model.eval().to(device)

    def score(self, image_bytes: bytes) -> dict:
        """Score a screenshot image for aesthetic quality.

        Returns:
            dict with 'aesthetic_score' (1-10), 'normalized_score' (0-100),
            and 'grade' (A+ to F).
        """
        image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        image_tensor = self.preprocess(image).unsqueeze(0).to(self.device)

        with torch.no_grad():
            # Get CLIP image embedding
            image_embedding = self.clip_model.encode_image(image_tensor)
            # Normalize embedding
            image_embedding = image_embedding / image_embedding.norm(dim=-1, keepdim=True)
            # Predict aesthetic score
            raw_score = self.aesthetic_model(image_embedding.float())

        score = float(raw_score.squeeze().cpu().numpy())
        # Clamp to valid range
        score = max(1.0, min(10.0, score))
        normalized = (score - 1.0) / 9.0 * 100.0

        return {
            "aesthetic_score": round(score, 2),
            "normalized_score": round(normalized, 1),
            "grade": self._score_to_grade(normalized),
        }

    @staticmethod
    def _score_to_grade(normalized: float) -> str:
        if normalized >= 90:
            return "A+"
        elif normalized >= 80:
            return "A"
        elif normalized >= 70:
            return "B+"
        elif normalized >= 60:
            return "B"
        elif normalized >= 50:
            return "C+"
        elif normalized >= 40:
            return "C"
        elif normalized >= 30:
            return "D"
        else:
            return "F"
