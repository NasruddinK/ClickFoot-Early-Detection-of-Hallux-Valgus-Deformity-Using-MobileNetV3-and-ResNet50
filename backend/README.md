---
title: ClickFoot API
emoji: 🦶
colorFrom: indigo
colorTo: green
sdk: docker
app_port: 7860
pinned: false
---

# ClickFoot API

Early Detection of Hallux Valgus Deformity using Deep Learning — ResNet-50 classifier with Grad-CAM.

- `GET /health` — status and class names
- `POST /predict` — multipart image upload
- `POST /predict/base64` — JSON `{ "image": "<base64>" }`
- `GET /docs` — interactive API docs
