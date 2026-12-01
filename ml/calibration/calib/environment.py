import json
from multiprocessing import Pool

import numpy as np
import pandas as pd
from PIL import Image

from calib import features
from calib.inhouse_face import FACE_CSV, FRAMES
from calib.paths import DATA, RAW, RESULTS

SESSIONS_CSV = DATA / "inhouse" / "sessions.csv"
OUT = RESULTS / "environment.json"
FRAME_CSV = RAW / "environment_frames.csv"

BACKGROUND_WIDTH = 160
GLARE_WIDTH = 640
PERSON_HALF_WIDTH = 1.6
PERSON_TOP = 0.9
EDGE_GRID = (16, 24, 32, 48)
LENS_WIDTH = 1.6
LENS_HEIGHT = 1.1
BRIGHT_GRID = (200, 215, 230, 245)
RIGHT_EYE = (33, 133, 159, 145)
LEFT_EYE = (362, 263, 386, 374)
FRAMES_PER_SESSION = 150
CHECK_SAMPLES = 10
NEGATIVE_QUANTILE = 0.995
MARGIN = 1.25
GLARE_BRIGHT = 200
MIN_GLARE = 0.01
BUSY_EDGE = 24
BUSY_CUTOFF = 0.072


def luma(rgb: np.ndarray) -> np.ndarray:
    rgb = rgb.astype(np.float32)
    return 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]


def resize_width(image: Image.Image, width: int) -> Image.Image:
    height = max(1, round(image.height * width / image.width))
    return image.resize((width, height), Image.BILINEAR)


def person_mask(shape: tuple[int, int], face: tuple[float, float, float, float]) -> np.ndarray:
    h, w = shape
    fx, fy, fw, fh = face
    x1 = int(np.floor((fx - PERSON_HALF_WIDTH * fw) * w))
    x2 = int(np.ceil((fx + PERSON_HALF_WIDTH * fw) * w))
    y1 = int(np.floor((fy - PERSON_TOP * fh) * h))
    mask = np.zeros((h, w), dtype=bool)
    mask[max(0, y1) :, max(0, x1) : min(w, x2)] = True
    return mask


def edge_map(gray: np.ndarray, threshold: float) -> np.ndarray:
    gx = np.zeros_like(gray)
    gy = np.zeros_like(gray)
    gx[:, :-1] = np.abs(gray[:, 1:] - gray[:, :-1])
    gy[:-1, :] = np.abs(gray[1:, :] - gray[:-1, :])
    return (gx + gy) >= threshold


def background_busyness(
    gray: np.ndarray, face: tuple[float, float, float, float], threshold: float
) -> float:
    background = ~person_mask(gray.shape, face)
    total = int(background.sum())
    if total == 0:
        return 0.0
    return float((edge_map(gray, threshold) & background).sum() / total)


def lens_box(points: np.ndarray, eye: tuple[int, int, int, int]) -> tuple[int, int, int, int]:
    a, b = points[eye[0]], points[eye[1]]
    width = float(np.hypot(*(b - a)))
    cx, cy = (a + b) / 2
    half_w, half_h = LENS_WIDTH * width / 2, LENS_HEIGHT * width / 2
    return (
        int(np.floor(cx - half_w)),
        int(np.floor(cy - half_h)),
        int(np.ceil(cx + half_w)),
        int(np.ceil(cy + half_h)),
    )


def glare_fraction(gray: np.ndarray, points: np.ndarray, bright: float) -> float:
    h, w = gray.shape
    hits = 0
    total = 0
    for eye in (RIGHT_EYE, LEFT_EYE):
        x1, y1, x2, y2 = lens_box(points, eye)
        patch = gray[max(0, y1) : min(h, y2), max(0, x1) : min(w, x2)]
        hits += int((patch >= bright).sum())
        total += patch.size
    return float(hits / total) if total else 0.0


def one_frame(rel: str) -> dict:
    import mediapipe as mp

    image = Image.open(FRAMES / rel).convert("RGB")
    small = resize_width(image, GLARE_WIDTH)
    res = features._landmarker.detect(
        mp.Image(image_format=mp.ImageFormat.SRGB, data=np.asarray(small))
    )
    if not res.face_landmarks:
        return {"frame": rel, "detected": False}
    w, h = small.size
    norm = np.array([(lm.x, lm.y) for lm in res.face_landmarks[0]])
    x1, y1 = norm.min(axis=0)
    x2, y2 = norm.max(axis=0)
    face = ((x1 + x2) / 2, (y1 + y2) / 2, x2 - x1, y2 - y1)
    glare_gray = luma(np.asarray(small))
    points = norm * [w, h]
    background_gray = luma(np.asarray(resize_width(image, BACKGROUND_WIDTH)))
    row = {"frame": rel, "detected": True}
    for t in EDGE_GRID:
        row[f"busy_{t}"] = background_busyness(background_gray, face, t)
    for b in BRIGHT_GRID:
        row[f"glare_{b}"] = glare_fraction(glare_gray, points, b)
    return row


def init() -> None:
    from mediapipe.tasks.python import BaseOptions, vision

    opts = vision.FaceLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=str(features.FACE_MODEL)), num_faces=1
    )
    features._landmarker = vision.FaceLandmarker.create_from_options(opts)


def glasses_labels(path=SESSIONS_CSV) -> dict[str, bool]:
    sessions = pd.read_csv(path, dtype=str, keep_default_na=False)
    labelled = sessions[sessions["glasses"].isin(["yes", "no"])]
    return {f"{r.participant}_{r.session}": r.glasses == "yes" for r in labelled.itertuples()}


def sample_frames(face: pd.DataFrame, per_session: int = FRAMES_PER_SESSION) -> pd.DataFrame:
    face = face[face["detected"].fillna(False).astype(bool)].copy()
    face["sid"] = face["person"] + "_" + face["session"]
    parts = []
    for _, g in face.groupby("sid"):
        step = max(1, len(g) // per_session)
        parts.append(g.sort_values(["stem", "t"]).iloc[::step].head(per_session))
    return pd.concat(parts, ignore_index=True)


def check_medians(values: pd.Series, n: int = CHECK_SAMPLES) -> np.ndarray:
    v = values.to_numpy()
    return np.array([np.median(v[i : i + n]) for i in range(0, len(v) - n + 1, n)])


def choose_cutoff(negatives: np.ndarray, floor: float = MIN_GLARE) -> float:
    return max(float(np.quantile(negatives, NEGATIVE_QUANTILE) * MARGIN), floor)


def session_rates(df: pd.DataFrame, column: str, cutoff: float) -> dict[str, float]:
    out = {}
    for sid, g in df.groupby("sid"):
        medians = check_medians(g[column])
        out[sid] = round(float((medians >= cutoff).mean()), 3) if len(medians) else None
    return out


def extract(workers: int = 8) -> pd.DataFrame:
    if FRAME_CSV.exists():
        return pd.read_csv(FRAME_CSV)
    sampled = sample_frames(pd.read_csv(FACE_CSV))
    with Pool(workers, initializer=init) as pool:
        rows = pool.map(one_frame, sampled["frame"].tolist(), chunksize=8)
    df = sampled[["frame", "sid", "person", "session", "part", "clip"]].merge(
        pd.DataFrame(rows), on="frame"
    )
    df = df[df["detected"].astype(bool)]
    FRAME_CSV.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(FRAME_CSV, index=False)
    return df


def main() -> None:
    df = extract()
    glasses = glasses_labels()
    df["glasses"] = df["sid"].map(glasses)
    no_glasses = df[df["glasses"].eq(False)]
    glare_grid = {}
    for b in BRIGHT_GRID:
        column = f"glare_{b}"
        negatives = np.concatenate([check_medians(g[column]) for _, g in no_glasses.groupby("sid")])
        cutoff = choose_cutoff(negatives)
        glare_grid[str(b)] = {
            "cutoff": round(cutoff, 4),
            "warn_rate": session_rates(df, column, cutoff),
        }
    chosen = glare_grid[str(GLARE_BRIGHT)]
    busy_column = f"busy_{BUSY_EDGE}"
    summary = {
        "frames": int(len(df)),
        "sessions": {
            sid: {
                "glasses": glasses.get(sid),
                "frames": int(len(g)),
                "glare_median": round(float(g[f"glare_{GLARE_BRIGHT}"].median()), 4),
                "busy_median": round(float(g[busy_column].median()), 4),
            }
            for sid, g in df.groupby("sid")
        },
        "glare": {
            "params": {
                "width": GLARE_WIDTH,
                "brightLuma": GLARE_BRIGHT,
                "minFraction": chosen["cutoff"],
                "lensWidth": LENS_WIDTH,
                "lensHeight": LENS_HEIGHT,
            },
            "warn_rate": chosen["warn_rate"],
            "grid": glare_grid,
        },
        "background": {
            "params": {
                "width": BACKGROUND_WIDTH,
                "edgeThreshold": BUSY_EDGE,
                "busyFraction": BUSY_CUTOFF,
                "personHalfWidth": PERSON_HALF_WIDTH,
                "personTop": PERSON_TOP,
            },
            "warn_rate": session_rates(df, busy_column, BUSY_CUTOFF),
            "grid": {
                str(t): {
                    sid: round(float(g[f"busy_{t}"].median()), 4) for sid, g in df.groupby("sid")
                }
                for t in EDGE_GRID
            },
        },
        "checkSamples": CHECK_SAMPLES,
    }
    OUT.write_text(json.dumps(summary, indent=2) + "\n", encoding="utf-8")
    shown = {
        k: {"params": summary[k]["params"], "warn_rate": summary[k]["warn_rate"]}
        for k in ("glare", "background")
    }
    print(json.dumps({"sessions": summary["sessions"], **shown}, indent=1))


if __name__ == "__main__":
    main()
