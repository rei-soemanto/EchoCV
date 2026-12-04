import json
import time

import cv2
import numpy as np

from common.paths import ARTIFACTS, SHARED
from yolo.export_browser import letterbox, sample_frames, to_tensor

MODELS_DIR = SHARED.parent / "apps" / "web" / "public" / "models"
OUT = ARTIFACTS / "yolo" / "low_end_check.json"
SIZES = (640, 480, 416, 352, 320)
N_FRAMES = 200
KP_CONF = 0.5
TIMING_RUNS = 5


def session(path, threads: int = 1):
    import onnxruntime as ort

    options = ort.SessionOptions()
    options.intra_op_num_threads = threads
    options.inter_op_num_threads = 1
    return ort.InferenceSession(str(path), options, providers=["CPUExecutionProvider"])


def to_source(x, y, box: dict):
    return (x - box["left"]) / box["scale"], (y - box["top"]) / box["scale"]


def best_per_class(output: np.ndarray, num_classes: int, conf: float) -> dict[int, float]:
    out = output[0]
    scores = out[4 : 4 + num_classes]
    found = {}
    for c in range(num_classes):
        s = float(scores[c].max())
        if s >= conf:
            found[c] = s
    return found


def top_person(output: np.ndarray, box: dict, conf: float):
    out = output[0]
    score = out[4]
    a = int(score.argmax())
    if score[a] < conf:
        return None
    cx, cy, w, h = out[0, a], out[1, a], out[2, a], out[3, a]
    x1, y1 = to_source(cx - w / 2, cy - h / 2, box)
    x2, y2 = to_source(cx + w / 2, cy + h / 2, box)
    kps = out[5:, a].reshape(-1, 3)
    kx, ky = to_source(kps[:, 0], kps[:, 1], box)
    return {"box": (x1, y1, x2, y2), "kps": np.stack([kx, ky, kps[:, 2]], axis=1)}


def run(sess, image, size: int):
    lb, box = letterbox(image, size)
    tensor = to_tensor(lb)
    name = sess.get_inputs()[0].name
    return sess.run(None, {name: tensor})[0], box, tensor


def agreement(reference: list[set], other: list[set]) -> float:
    same = [a == b for a, b in zip(reference, other, strict=True)]
    return round(float(np.mean(same)), 3) if same else 0.0


def main() -> None:
    manifest = json.loads((SHARED / "vision-models.json").read_text(encoding="utf-8"))["models"]
    thresholds = json.loads((SHARED / "thresholds.json").read_text(encoding="utf-8"))["posture"]
    conf = thresholds["predictConf"]
    detector_conf = thresholds["detectorRule"]["conf"]
    frames = [cv2.imread(str(p)) for p in sample_frames(N_FRAMES)]
    keys = ("pose", "objects", "behaviour")
    sessions = {k: session(MODELS_DIR / manifest[k]["file"]) for k in keys}
    nc = {
        "objects": len(manifest["objects"]["classes"]),
        "behaviour": len(manifest["behaviour"]["classes"]),
    }
    used_objects = set(int(c) for c in manifest["objects"].get("classIds", [])) or None
    results = {}
    reference = {}
    for size in SIZES:
        timing = {}
        for k in keys:
            _, _, tensor = run(sessions[k], frames[0], size)
            name = sessions[k].get_inputs()[0].name
            sessions[k].run(None, {name: tensor})
            start = time.perf_counter()
            for _ in range(TIMING_RUNS):
                sessions[k].run(None, {name: tensor})
            timing[k] = round((time.perf_counter() - start) / TIMING_RUNS * 1000, 1)
        people, behaviours, objects = [], [], []
        for image in frames:
            out, box, _ = run(sessions["pose"], image, size)
            people.append(top_person(out, box, conf))
            out, _, _ = run(sessions["behaviour"], image, size)
            behaviours.append(set(best_per_class(out, nc["behaviour"], detector_conf)))
            out, _, _ = run(sessions["objects"], image, size)
            found = set(best_per_class(out, nc["objects"], conf))
            objects.append(found & used_objects if used_objects else found)
        if size == SIZES[0]:
            reference = {"people": people, "behaviours": behaviours, "objects": objects}
        errors = []
        found_both = 0
        for ref, got in zip(reference["people"], people, strict=True):
            if ref is None or got is None:
                continue
            found_both += 1
            width = max(1.0, ref["box"][2] - ref["box"][0])
            ok = (ref["kps"][:, 2] >= KP_CONF) & (got["kps"][:, 2] >= KP_CONF)
            if ok.any():
                d = np.hypot(*(ref["kps"][ok, :2] - got["kps"][ok, :2]).T) / width
                errors.extend(d.tolist())
        ref_people = sum(p is not None for p in reference["people"])
        results[str(size)] = {
            "ms_per_frame_one_thread": timing,
            "ms_all_three": round(sum(timing.values()), 1),
            "person_found_vs_640": round(found_both / max(1, ref_people), 3),
            "keypoint_error_median_box_widths": round(float(np.median(errors)), 4)
            if errors
            else None,
            "keypoint_error_p90_box_widths": round(float(np.quantile(errors, 0.9)), 4)
            if errors
            else None,
            "behaviour_classes_same_as_640": agreement(reference["behaviours"], behaviours),
            "object_classes_same_as_640": agreement(reference["objects"], objects),
        }
        print(size, json.dumps(results[str(size)]), flush=True)
    OUT.write_text(
        json.dumps({"frames": len(frames), "sizes": results}, indent=2) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    main()
