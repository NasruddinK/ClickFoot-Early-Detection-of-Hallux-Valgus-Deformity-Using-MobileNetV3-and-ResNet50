"""
Hallux Valgus inference API (FastAPI + PyTorch).

Run:
    uvicorn main:app --host 0.0.0.0 --port 8000 --reload

Endpoints:
    GET  /health          -> {"status": "ok", "classes": [...]}
    POST /predict         -> multipart/form-data, field "file" (image)
    POST /predict/base64  -> JSON {"image": "<base64 or data URI>"}

Both predict endpoints return:
    {"status": "Normal", "confidence": 97.42,
     "probabilities": {"Normal": 97.42, "Early HV": 2.1, "Severe HV": 0.48}}
"""
import base64
import io
import os
from typing import Dict, List

import torch
import torch.nn.functional as F
from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel
from torchvision import transforms

from model_def import NUM_CLASSES, build_model

load_dotenv()

MODEL_PATH = os.getenv("MODEL_PATH", "model.pth")
# IMPORTANT: order must match the class index order used during training.
# torchvision ImageFolder sorts folder names alphabetically, e.g. folders
# "early", "normal", "severe" -> index 0=early, 1=normal, 2=severe.
CLASS_NAMES: List[str] = [
    c.strip() for c in os.getenv("CLASS_NAMES", "Normal,Early HV,Severe HV").split(",")
]
IMG_SIZE = int(os.getenv("IMG_SIZE", "224"))
ALLOWED_ORIGINS = os.getenv("ALLOWED_ORIGINS", "*").split(",")

if len(CLASS_NAMES) != NUM_CLASSES:
    raise RuntimeError(f"CLASS_NAMES must have {NUM_CLASSES} entries, got {CLASS_NAMES}")

device = torch.device("cuda" if torch.cuda.is_available() else "cpu")


def load_model() -> torch.nn.Module:
    model = build_model(NUM_CLASSES)
    checkpoint = torch.load(MODEL_PATH, map_location=device, weights_only=False)
    # Accept a raw state_dict, a wrapped dict, or a full pickled model.
    if isinstance(checkpoint, torch.nn.Module):
        model = checkpoint
    else:
        state = checkpoint
        for key in ("state_dict", "model_state_dict", "model"):
            if isinstance(checkpoint, dict) and key in checkpoint and isinstance(checkpoint[key], dict):
                state = checkpoint[key]
                break
        state = {k.replace("module.", "", 1): v for k, v in state.items()}  # strip DataParallel prefix
        model.load_state_dict(state, strict=True)
    model.to(device).eval()
    return model


model = load_model()

# Standard ImageNet preprocessing (ResNet-50 backbone).
preprocess = transforms.Compose(
    [
        transforms.Resize((IMG_SIZE, IMG_SIZE)),
        transforms.ToTensor(),
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
    ]
)

app = FastAPI(title="Automated HV Detection API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)


class Base64Request(BaseModel):
    image: str


def predict_image(image: Image.Image) -> Dict:
    tensor = preprocess(image.convert("RGB")).unsqueeze(0).to(device)
    with torch.no_grad():
        probs = F.softmax(model(tensor), dim=1)[0].cpu()
    idx = int(torch.argmax(probs))
    return {
        "status": CLASS_NAMES[idx],
        "confidence": round(float(probs[idx]) * 100, 2),
        "probabilities": {name: round(float(p) * 100, 2) for name, p in zip(CLASS_NAMES, probs)},
    }


def open_image(data: bytes) -> Image.Image:
    try:
        return Image.open(io.BytesIO(data))
    except UnidentifiedImageError:
        raise HTTPException(status_code=400, detail="File is not a valid image.")


@app.get("/health")
def health():
    return {"status": "ok", "device": str(device), "classes": CLASS_NAMES}


@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Empty file.")
    return predict_image(open_image(data))


@app.post("/predict/base64")
def predict_base64(body: Base64Request):
    payload = body.image.split(",", 1)[1] if body.image.startswith("data:") else body.image
    try:
        data = base64.b64decode(payload)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid base64 image.")
    return predict_image(open_image(data))
