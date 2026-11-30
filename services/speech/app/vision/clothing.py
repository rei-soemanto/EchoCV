from collections.abc import Sequence

import numpy as np

from app.vision.posture import Detection
from app.vision.settings import ClothingSpec


def upper_body_box(
    person: tuple[float, float, float, float], width: int, height: int, pad: float
) -> tuple[int, int, int, int]:
    x1, y1, x2, y2 = person
    pad_x, pad_y = (x2 - x1) * pad, (y2 - y1) * pad
    return (
        max(0, round(x1 - pad_x)),
        max(0, round(y1 - pad_y)),
        min(width, round(x2 + pad_x)),
        min(height, round(y2 + pad_y)),
    )


def center_square(box: tuple[int, int, int, int]) -> tuple[int, int, int, int]:
    x1, y1, x2, y2 = box
    side = min(x2 - x1, y2 - y1)
    left = x1 + (x2 - x1 - side) // 2
    top = y1 + (y2 - y1 - side) // 2
    return left, top, left + side, top + side


def top_person(people: Sequence[Detection]) -> Detection | None:
    return max(people, key=lambda p: p.score, default=None)


def crop_tensor(rgb: np.ndarray, box: tuple[int, int, int, int], size: int) -> np.ndarray | None:
    import cv2

    x1, y1, x2, y2 = center_square(box)
    if x2 - x1 < 2 or y2 - y1 < 2:
        return None
    crop = cv2.resize(rgb[y1:y2, x1:x2], (size, size), interpolation=cv2.INTER_LINEAR)
    return np.ascontiguousarray(crop.transpose(2, 0, 1)[None], dtype=np.float32) / 255.0


def clothing_summary(formal_probs: Sequence[float], min_confidence: float) -> dict | None:
    if not formal_probs:
        return None
    mean = float(np.mean(formal_probs))
    if mean >= min_confidence:
        label = "formal"
    elif mean <= 1 - min_confidence:
        label = "casual"
    else:
        label = "unsure"
    return {"label": label, "formal_prob": round(mean, 3), "samples": len(formal_probs)}


class OnnxClothing:
    def __init__(self, path: str, spec: ClothingSpec) -> None:
        import onnxruntime as ort

        self.spec = spec
        self.session = ort.InferenceSession(path, providers=["CPUExecutionProvider"])
        self.input_name = self.session.get_inputs()[0].name

    def formal_prob(self, rgb: np.ndarray, people: Sequence[Detection]) -> float | None:
        person = top_person(people)
        if person is None:
            return None
        height, width = rgb.shape[:2]
        box = upper_body_box(person.box, width, height, self.spec.crop_pad)
        tensor = crop_tensor(rgb, box, self.spec.input_size)
        if tensor is None:
            return None
        probs = self.session.run(None, {self.input_name: tensor})[0][0]
        return float(probs[self.spec.formal_index])
