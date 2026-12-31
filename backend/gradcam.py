"""
Grad-CAM for the ResNet-50 HV classifier.

Uses the output of `layer4` (last conv block, 2048 x 7 x 7 for a 224 input) as the
target layer. No hooks are registered, so it is safe with concurrent requests.

Reference: Selvaraju et al., "Grad-CAM: Visual Explanations from Deep Networks via
Gradient-based Localization", ICCV 2017.
"""
import base64
import io
from typing import Tuple

import numpy as np
import torch
import torch.nn.functional as F
from PIL import Image


def forward_with_features(model: torch.nn.Module, x: torch.Tensor) -> Tuple[torch.Tensor, torch.Tensor]:
    """Runs a torchvision ResNet manually and returns (logits, layer4 activations)."""
    x = model.maxpool(model.relu(model.bn1(model.conv1(x))))
    x = model.layer3(model.layer2(model.layer1(x)))
    feats = model.layer4(x)
    logits = model.fc(torch.flatten(model.avgpool(feats), 1))
    return logits, feats


def compute_cam(model: torch.nn.Module, tensor: torch.Tensor, class_idx: int | None = None):
    """Returns (probs [C], class_idx, cam [h, w] in 0..1 at feature-map resolution)."""
    tensor = tensor.clone().requires_grad_(False)
    with torch.enable_grad():
        logits, feats = forward_with_features(model, tensor)
        probs = F.softmax(logits, dim=1)[0].detach()
        if class_idx is None:
            class_idx = int(torch.argmax(probs))
        grads = torch.autograd.grad(logits[0, class_idx], feats)[0]  # [1, K, h, w]

    weights = grads.mean(dim=(2, 3), keepdim=True)            # global-average-pooled gradients
    cam = F.relu((weights * feats).sum(dim=1))[0].detach()    # [h, w]
    cam = cam - cam.min()
    cam = cam / cam.max() if cam.max() > 0 else cam
    return probs.cpu(), class_idx, cam.cpu()


def _jet(x: np.ndarray) -> np.ndarray:
    """Jet colormap: 0 -> blue, 0.5 -> green/yellow, 1 -> red. x in [0,1], returns uint8 RGB."""
    r = np.clip(1.5 - np.abs(4 * x - 3), 0, 1)
    g = np.clip(1.5 - np.abs(4 * x - 2), 0, 1)
    b = np.clip(1.5 - np.abs(4 * x - 1), 0, 1)
    return (np.stack([r, g, b], axis=-1) * 255).astype(np.uint8)


def _to_data_uri(img: Image.Image, fmt: str = "JPEG") -> str:
    buf = io.BytesIO()
    img.save(buf, format=fmt, quality=88)
    mime = "image/jpeg" if fmt == "JPEG" else "image/png"
    return f"data:{mime};base64,{base64.b64encode(buf.getvalue()).decode()}"


def render(image: Image.Image, cam: torch.Tensor, max_side: int = 512) -> Tuple[str, str]:
    """Builds (overlay_data_uri, heatmap_data_uri) at the original image's aspect ratio."""
    img = image.convert("RGB")
    img.thumbnail((max_side, max_side))
    w, h = img.size

    cam_up = F.interpolate(cam[None, None], size=(h, w), mode="bilinear", align_corners=False)[0, 0].numpy()
    cam_up = np.clip(cam_up, 0, 1)
    heat = _jet(cam_up)

    base = np.asarray(img).astype(np.float32)
    alpha = (0.25 + 0.45 * cam_up)[..., None]  # stronger colour where the model looked most
    overlay = (base * (1 - alpha) + heat.astype(np.float32) * alpha).clip(0, 255).astype(np.uint8)

    return _to_data_uri(Image.fromarray(overlay)), _to_data_uri(Image.fromarray(heat))
