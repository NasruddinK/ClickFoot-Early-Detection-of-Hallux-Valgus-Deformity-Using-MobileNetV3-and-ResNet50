"""
Model definition matching the uploaded model.pth.

Inspection of the checkpoint (state_dict, 322 tensors) shows:
  - torchvision ResNet-50 backbone (layers [3, 4, 6, 3], conv1 64x3x7x7)
  - custom classifier head stored under `fc`:
        fc.0  -> Dropout        (no weights)
        fc.1  -> Linear(2048, 128)
        fc.2  -> ReLU           (no weights)
        fc.3  -> Dropout        (no weights)
        fc.4  -> Linear(128, 3)
  => 3 output classes.

The dropout probabilities are not stored in the checkpoint; they have no
effect at inference time (model.eval()), so any value works here.
"""
import torch.nn as nn
from torchvision import models

NUM_CLASSES = 3


def build_model(num_classes: int = NUM_CLASSES) -> nn.Module:
    model = models.resnet50(weights=None)
    model.fc = nn.Sequential(
        nn.Dropout(0.5),
        nn.Linear(model.fc.in_features, 128),
        nn.ReLU(inplace=True),
        nn.Dropout(0.3),
        nn.Linear(128, num_classes),
    )
    return model
