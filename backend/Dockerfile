# ClickFoot model server — container for Google Cloud Run (or any Docker host)
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# CPU-only PyTorch wheels (much smaller than the default CUDA build).
RUN pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu

COPY requirements.txt .
RUN pip install -r requirements.txt

COPY main.py model_def.py gradcam.py quality.py model.pth ./

# Class order must match training (see README). Override in Cloud Run settings if needed.
ENV MODEL_PATH=model.pth \
    CLASS_NAMES="Early HV,Normal,Severe HV" \
    IMG_SIZE=224 \
    ALLOWED_ORIGINS=*

# Cloud Run provides $PORT (default 8080).
CMD exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8080}
