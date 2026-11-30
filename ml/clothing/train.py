import argparse
import json
import shutil

from ultralytics import YOLO

from common.paths import ARTIFACTS, DATA
from common.provenance import write_provenance

RUNS = ARTIFACTS / "clothing" / "runs"
DATASET = DATA / "clothing" / "cls"
IMGSZ = 224


def train(name: str, weights: str, epochs: int, patience: int, batch: int, smoke: bool):
    model = YOLO(weights)
    return model.train(
        data=str(DATASET),
        imgsz=IMGSZ,
        epochs=1 if smoke else epochs,
        fraction=0.1 if smoke else 1.0,
        patience=patience,
        batch=batch,
        amp=True,
        workers=4,
        seed=0,
        project=str(RUNS),
        name=f"smoke_{name}" if smoke else name,
        exist_ok=True,
        plots=not smoke,
    )


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--name", default="v1")
    ap.add_argument("--weights", default="yolo26n-cls.pt")
    ap.add_argument("--epochs", type=int, default=50)
    ap.add_argument("--patience", type=int, default=10)
    ap.add_argument("--batch", type=int, default=64)
    ap.add_argument("--smoke", action="store_true")
    args = ap.parse_args()
    train(args.name, args.weights, args.epochs, args.patience, args.batch, args.smoke)
    if args.smoke:
        return
    run = RUNS / args.name
    out = ARTIFACTS / "clothing" / args.name
    out.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(run / "weights" / "best.pt", out / "best.pt")
    best = YOLO(out / "best.pt")
    metrics = {}
    for split in ("val", "test"):
        result = best.val(data=str(DATASET), split=split, imgsz=IMGSZ, plots=False, verbose=False)
        metrics[split] = {"top1": float(result.top1)}
    (out / "metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    write_provenance(
        out,
        ["rf_clothing_style"],
        f"{args.weights} (Ultralytics, AGPL-3.0, ImageNet-pretrained)",
        "Upper-body crops, formal vs casual. Feedback only, never scored (BR-09).",
    )
    print(json.dumps(metrics))


if __name__ == "__main__":
    main()
