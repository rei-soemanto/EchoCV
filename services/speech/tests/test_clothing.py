import numpy as np
import pytest

from app.vision.clothing import (
    center_square,
    clothing_summary,
    crop_tensor,
    top_person,
    upper_body_box,
)
from app.vision.posture import Detection
from app.vision.settings import vision_settings
from app.vision.tracker import Frame, visual_metrics
from app.vision.video import video_frames


def test_upper_body_box_pads_and_clips_to_the_frame():
    assert upper_body_box((100.0, 50.0, 300.0, 250.0), 640, 480, 0.05) == (90, 40, 310, 260)
    assert upper_body_box((0.0, 0.0, 640.0, 480.0), 640, 480, 0.05) == (0, 0, 640, 480)


def test_center_square_keeps_the_middle_of_a_tall_box():
    assert center_square((0, 0, 100, 300)) == (0, 100, 100, 200)
    assert center_square((10, 0, 210, 100)) == (60, 0, 160, 100)


def test_top_person_is_the_most_confident_detection():
    low = Detection(box=(0, 0, 1, 1), score=0.4, class_id=0)
    high = Detection(box=(0, 0, 2, 2), score=0.9, class_id=0)
    assert top_person([low, high]) is high
    assert top_person([]) is None


def test_crop_tensor_has_the_model_input_shape():
    pytest.importorskip("cv2")
    rgb = np.full((480, 640, 3), 255, dtype=np.uint8)
    tensor = crop_tensor(rgb, (100, 50, 400, 450), 224)
    assert tensor.shape == (1, 3, 224, 224)
    assert float(tensor.max()) == 1.0
    assert crop_tensor(rgb, (10, 10, 11, 400), 224) is None


def test_summary_needs_the_minimum_confidence_either_way():
    assert clothing_summary([], 0.8) is None
    assert clothing_summary([0.9, 0.85], 0.8)["label"] == "formal"
    assert clothing_summary([0.1, 0.15], 0.8)["label"] == "casual"
    unsure = clothing_summary([0.9, 0.1], 0.8)
    assert unsure == {"label": "unsure", "formal_prob": 0.5, "samples": 2}


class SampledVision:
    def __init__(self, every_ms: float | None) -> None:
        self.every_ms = every_ms
        self.calls: list[float] = []

    @property
    def clothing_every_ms(self) -> float | None:
        return self.every_ms

    def frames(self, path):
        for i in range(30):
            yield i * 500.0, np.zeros((72, 128, 3), dtype=np.uint8)

    def face(self, rgb, time_ms):
        return None

    def detect(self, rgb):
        return [Detection(box=(10, 5, 100, 70), score=0.9, class_id=0)], [], []

    def clothing(self, rgb, people):
        self.calls.append(1.0)
        return 0.95


def test_clothing_runs_once_per_sample_interval():
    engine = SampledVision(5000.0)
    frames = video_frames(None, engine)
    assert len(engine.calls) == 3
    assert [f.time_ms for f in frames if f.clothing is not None] == [0.0, 5000.0, 10000.0]


def test_clothing_is_skipped_without_the_model():
    engine = SampledVision(None)
    frames = video_frames(None, engine)
    assert engine.calls == []
    assert all(f.clothing is None for f in frames)


def test_visual_metrics_report_the_clothing_summary():
    cfg = vision_settings()
    if cfg.clothing is None:
        return
    frames = [Frame(time_ms=i * 1000.0, face=None, clothing=0.05) for i in range(3)]
    metrics = visual_metrics(frames, 0, 3000, cfg)
    assert metrics.clothing.label == "casual"
    assert metrics.clothing.samples == 3
    assert metrics.model_dump(by_alias=True)["clothing"]["formalProb"] == 0.05
