"""
TranSalNet model loader — loads the pre-trained TranSalNet_Res saliency model.
Weights: pretrained on SALICON (10K images with eye-tracking data).
Source: https://github.com/LJOVO/TranSalNet
"""

import sys
import os
import torch
import logging

logger = logging.getLogger(__name__)

TRANSALNET_DIR = os.environ.get(
    "TRANSALNET_DIR",
    os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../data/models/transalnet"))
)
WEIGHTS_PATH = os.path.join(TRANSALNET_DIR, "pretrained_models", "TranSalNet_Res.pth")


def load_transalnet():
    """Load TranSalNet_Res model with pre-trained weights.
    Returns the model in eval mode, or None if loading fails."""
    if not os.path.exists(WEIGHTS_PATH):
        logger.warning(f"TranSalNet weights not found at {WEIGHTS_PATH}")
        return None

    try:
        # Add TranSalNet source to path
        if TRANSALNET_DIR not in sys.path:
            sys.path.insert(0, TRANSALNET_DIR)

        # TranSalNet_Res.py loads backbone from relative path 'pretrained_models/'
        # so we need to temporarily change working directory
        original_cwd = os.getcwd()
        os.chdir(TRANSALNET_DIR)
        try:
            from TranSalNet_Res import TranSalNet
            model = TranSalNet()
        finally:
            os.chdir(original_cwd)

        state_dict = torch.load(WEIGHTS_PATH, map_location="cpu", weights_only=False)
        model.load_state_dict(state_dict)
        model.eval()
        logger.info(f"TranSalNet_Res loaded from {WEIGHTS_PATH}")
        return model
    except Exception as e:
        logger.error(f"Failed to load TranSalNet: {e}")
        return None
