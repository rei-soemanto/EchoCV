import json

import numpy as np
import pytest

from app.config import REPO
from app.vision.settings import vision_settings
from app.vision.yolo import Letterbox, OnnxYolo, decode

FIXTURES = REPO / "ml" / "data" / "browser_parity"
MODELS = ("pose", "objects", "behaviour")


def fixture(name: str):
    meta = json.loads((FIXTURES / f"{name}.json").read_text(encoding="utf-8"))
    lb = meta["letterbox"]
    box = Letterbox(
        scale=lb["scale"],
        left=lb["left"],
        top=lb["top"],
        resized_width=lb["resizedWidth"],
        resized_height=lb["resizedHeight"],
        input_width=lb["inputWidth"],
        input_height=lb["inputHeight"],
        source_width=lb["sourceWidth"],
        source_height=lb["sourceHeight"],
    )
    tensor = np.fromfile(FIXTURES / f"{name}.input.bin", dtype=np.float32).reshape(
        1, 3, box.input_height, box.input_width
    )
    output = np.fromfile(FIXTURES / f"{name}.output.bin", dtype=np.float32).reshape(
        meta["outputShape"]
    )
    return meta, box, tensor, output


def ready(name: str) -> bool:
    spec = getattr(vision_settings(), name)
    model = vision_settings().model_dir / spec.file
    return (FIXTURES / f"{name}.json").exists() and model.exists()


@pytest.mark.parametrize("name", MODELS)
def test_server_decoding_matches_the_browser_fixture(name):
    if not (FIXTURES / f"{name}.json").exists():
        pytest.skip("browser parity fixtures are not exported on this machine")
    meta, box, _, output = fixture(name)
    spec = getattr(vision_settings(), name)
    found = decode(output, box, spec, meta["conf"])
    assert len(found) == len(meta["expected"])
    for got, want in zip(found, meta["expected"], strict=True):
        assert got.class_id == want["cls"]
        assert got.score == pytest.approx(want["conf"], abs=1e-4)
        assert got.box == pytest.approx(tuple(want["box"]), abs=0.05)


@pytest.mark.parametrize("name", MODELS)
def test_server_runs_the_same_model_version_as_the_browser(name):
    pytest.importorskip("onnxruntime")
    if not ready(name):
        pytest.skip("vision models or parity fixtures are missing on this machine")
    meta, box, tensor, output = fixture(name)
    spec = getattr(vision_settings(), name)
    model = OnnxYolo(str(vision_settings().model_dir / spec.file), spec)
    raw = model.session.run(None, {model.input: tensor})[0]
    assert raw.shape == output.shape
    assert float(np.abs(raw - output).max()) < 1e-3
    assert len(model.detect(tensor, box, meta["conf"])) == len(meta["expected"])
