import argparse
import hashlib
import json
import shutil
from pathlib import Path

import numpy as np
from PIL import Image

from common.paths import ARTIFACTS, DATA, REPO_ROOT, SHARED

IMGSZ = 224
FILE = "clothing-v1.onnx"
MIN_CONFIDENCE = 0.8
SAMPLE_EVERY_SECONDS = 5
CROP_PAD = 0.05
CALIBRATION_SAMPLES = 3
PUBLIC = REPO_ROOT / "apps" / "web" / "public" / "models"
MANIFEST = SHARED / "vision-models.json"
FIXTURES = DATA / "browser_parity"
TEST_CROPS = DATA / "clothing" / "cls" / "test"


def center_square(width: int, height: int) -> tuple[int, int, int, int]:
    side = min(width, height)
    left = (width - side) // 2
    top = (height - side) // 2
    return left, top, left + side, top + side


def to_tensor(image: Image.Image, size: int = IMGSZ) -> np.ndarray:
    rgb = image.convert("RGB")
    square = rgb.crop(center_square(rgb.width, rgb.height)).resize((size, size), Image.BILINEAR)
    array = np.asarray(square, dtype=np.float32) / 255.0
    return np.ascontiguousarray(array.transpose(2, 0, 1)[None])


def manifest_entry(onnx_path: Path, names: dict[int, str], output: list) -> dict:
    return {
        "file": FILE,
        "task": "classify",
        "inputSize": IMGSZ,
        "output": output,
        "sha256": hashlib.sha256(onnx_path.read_bytes()).hexdigest(),
        "bytes": onnx_path.stat().st_size,
        "classes": {str(i): n for i, n in names.items()},
        "minConfidence": MIN_CONFIDENCE,
        "sampleEverySeconds": SAMPLE_EVERY_SECONDS,
        "calibrationSamples": CALIBRATION_SAMPLES,
        "cropPad": CROP_PAD,
    }


def main() -> None:
    import onnxruntime as ort
    from ultralytics import YOLO

    ap = argparse.ArgumentParser()
    ap.add_argument("--version", default="v1")
    args = ap.parse_args()
    folder = ARTIFACTS / "clothing" / args.version
    pt = YOLO(folder / "best.pt")
    exported = Path(pt.export(format="onnx", imgsz=IMGSZ, simplify=True, dynamic=False))
    onnx_path = folder / FILE
    shutil.move(exported, onnx_path)
    session = ort.InferenceSession(str(onnx_path))
    input_name = session.get_inputs()[0].name
    import torch

    net = pt.model.float().eval().cpu()
    crops = sorted(TEST_CROPS.rglob("*.jpg"))
    agree, runtime_diff = 0, 0.0
    for crop in crops:
        tensor = to_tensor(Image.open(crop))
        ours = session.run(None, {input_name: tensor})[0][0]
        with torch.no_grad():
            raw = net(torch.from_numpy(tensor))
        same_input = (raw[0] if isinstance(raw, tuple) else raw)[0].numpy()
        runtime_diff = max(runtime_diff, float(np.abs(ours - same_input).max()))
        theirs = pt.predict(str(crop), imgsz=IMGSZ, verbose=False)[0].probs.data.cpu().numpy()
        agree += int(ours.argmax() == theirs.argmax())
    parity = {
        "images": len(crops),
        "runtime_max_prob_diff": round(runtime_diff, 5),
        "preprocess_top1_agree": agree,
        "pass": len(crops) > 0 and runtime_diff <= 0.01 and agree / len(crops) >= 0.97,
    }
    (folder / "onnx_parity.json").write_text(json.dumps(parity, indent=2), encoding="utf-8")
    print(parity)
    if not parity["pass"]:
        raise SystemExit("clothing parity failed")
    sample = to_tensor(Image.open(crops[0]))
    FIXTURES.mkdir(parents=True, exist_ok=True)
    sample.tofile(FIXTURES / "clothing.input.bin")
    probs = session.run(None, {input_name: sample})[0].astype(np.float32)
    probs.tofile(FIXTURES / "clothing.output.bin")
    (FIXTURES / "clothing.json").write_text(
        json.dumps({"outputShape": list(probs.shape)}), encoding="utf-8"
    )
    PUBLIC.mkdir(parents=True, exist_ok=True)
    shutil.copy2(onnx_path, PUBLIC / FILE)
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    output = [int(d) for d in session.get_outputs()[0].shape]
    manifest["models"]["clothing"] = manifest_entry(onnx_path, pt.names, output)
    manifest.setdefault("parity", {})["clothing"] = parity
    MANIFEST.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"{FILE} -> {PUBLIC}, manifest -> {MANIFEST}")


if __name__ == "__main__":
    main()
