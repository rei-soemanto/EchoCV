import argparse
import shutil
from collections import Counter
from pathlib import Path

import yaml
from PIL import Image

from common.paths import DATA

SOURCE = DATA / "roboflow" / "rf_clothing_style" / "export"
OUT = DATA / "clothing" / "cls"
CLASS_MAP = {
    "Formal": "formal",
    "Casual": "casual",
    "Streetwear": "casual",
    "athletic wear": "casual",
    "Other": None,
}
SPLITS = {"train": "train", "valid": "val", "test": "test"}
UPPER_FRACTION = 0.5
PAD_FRACTION = 0.05
MIN_SIDE = 64


def map_class(name: str) -> str | None:
    return CLASS_MAP.get(name)


def upper_body_box(
    cx: float, cy: float, w: float, h: float, img_w: int, img_h: int
) -> tuple[int, int, int, int]:
    left = (cx - w / 2) * img_w
    right = (cx + w / 2) * img_w
    top = (cy - h / 2) * img_h
    bottom = top + h * img_h * UPPER_FRACTION
    pad_x = (right - left) * PAD_FRACTION
    pad_y = (bottom - top) * PAD_FRACTION
    return (
        max(0, round(left - pad_x)),
        max(0, round(top - pad_y)),
        min(img_w, round(right + pad_x)),
        min(img_h, round(bottom + pad_y)),
    )


def big_enough(box: tuple[int, int, int, int]) -> bool:
    return box[2] - box[0] >= MIN_SIDE and box[3] - box[1] >= MIN_SIDE


def repeat_factor(counts: Counter, label: str) -> int:
    largest = max(counts.values())
    return max(1, round(largest / counts[label] / 1.5)) if counts[label] else 1


def parse_label(line: str) -> tuple[int, float, float, float, float] | None:
    parts = line.split()
    if len(parts) == 5:
        cls, cx, cy, w, h = int(parts[0]), *map(float, parts[1:])
        return cls, cx, cy, w, h
    if len(parts) >= 7 and len(parts) % 2 == 1:
        values = list(map(float, parts[1:]))
        xs, ys = values[0::2], values[1::2]
        left, right, top, bottom = min(xs), max(xs), min(ys), max(ys)
        return int(parts[0]), (left + right) / 2, (top + bottom) / 2, right - left, bottom - top
    return None


def read_boxes(label_file: Path) -> list[tuple[int, float, float, float, float]]:
    parsed = (parse_label(line) for line in label_file.read_text().splitlines())
    return [box for box in parsed if box is not None]


def build(source: Path = SOURCE, out: Path = OUT) -> dict[str, Counter]:
    names = yaml.safe_load((source / "data.yaml").read_text())["names"]
    if out.exists():
        shutil.rmtree(out)
    counts: dict[str, Counter] = {}
    for src_split, split in SPLITS.items():
        counts[split] = Counter()
        written: dict[str, list[Path]] = {"formal": [], "casual": []}
        for image_path in sorted((source / src_split / "images").iterdir()):
            label_file = source / src_split / "labels" / f"{image_path.stem}.txt"
            if not label_file.exists():
                continue
            boxes = read_boxes(label_file)
            if not boxes:
                continue
            with Image.open(image_path) as img:
                rgb = img.convert("RGB")
                for i, (cls, cx, cy, w, h) in enumerate(boxes):
                    label = map_class(names[cls])
                    if label is None:
                        continue
                    box = upper_body_box(cx, cy, w, h, rgb.width, rgb.height)
                    if not big_enough(box):
                        continue
                    dest = out / split / label / f"{image_path.stem}_{i}.jpg"
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    rgb.crop(box).save(dest, quality=92)
                    written[label].append(dest)
                    counts[split][label] += 1
        if split == "train":
            for label, files in written.items():
                for r in range(1, repeat_factor(counts[split], label)):
                    for f in files:
                        shutil.copyfile(f, f.with_name(f"{f.stem}_r{r}{f.suffix}"))
    return counts


def main() -> None:
    argparse.ArgumentParser().parse_args()
    for split, c in build().items():
        print(split, dict(c))


if __name__ == "__main__":
    main()
