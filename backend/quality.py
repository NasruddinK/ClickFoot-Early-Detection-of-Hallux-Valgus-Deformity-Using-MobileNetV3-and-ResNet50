"""
Photo quality check for ClickFoot scans.

Gives simple, explainable measures that match the capture guide:
  - brightness : mean grey level 0-255      (too dark / over-exposed)
  - contrast   : std-dev of grey levels      (flat, washed-out photo)
  - sharpness  : variance of the Laplacian   (blur / camera shake)

Thresholds are deliberately conservative; they warn, they never block a prediction.
"""
from typing import Dict, List

import numpy as np
from PIL import Image

DARK, BRIGHT = 60, 215
LOW_CONTRAST = 25
BLURRY = 15.0


def _laplacian_variance(gray: np.ndarray) -> float:
    g = gray.astype(np.float32)
    lap = (
        -4 * g[1:-1, 1:-1]
        + g[:-2, 1:-1] + g[2:, 1:-1]
        + g[1:-1, :-2] + g[1:-1, 2:]
    )
    return float(lap.var())


def check_quality(image: Image.Image) -> Dict:
    gray_img = image.convert("L")
    gray_img.thumbnail((512, 512))  # normalise scale so sharpness is comparable between photos
    gray = np.asarray(gray_img)

    brightness = float(gray.mean())
    contrast = float(gray.std())
    sharpness = _laplacian_variance(gray)

    warnings: List[str] = []
    if brightness < DARK:
        warnings.append("Photo is too dark — use brighter, even lighting or the torch.")
    elif brightness > BRIGHT:
        warnings.append("Photo is over-exposed — avoid direct flash glare or strong sunlight.")
    if contrast < LOW_CONTRAST:
        warnings.append("Low contrast — use a plain background that differs from your skin tone.")
    if sharpness < BLURRY:
        warnings.append("Photo may be blurry — hold the phone still and tap the screen to focus.")

    score = 100
    score -= 30 if (brightness < DARK or brightness > BRIGHT) else 0
    score -= 20 if contrast < LOW_CONTRAST else 0
    score -= 35 if sharpness < BLURRY else 0

    return {
        "brightness": round(brightness, 1),
        "contrast": round(contrast, 1),
        "sharpness": round(sharpness, 1),
        "score": max(score, 0),
        "ok": not warnings,
        "warnings": warnings,
    }
