import argparse
import csv
import difflib
import json
import re
import zipfile
from pathlib import Path

import numpy as np

from common.paths import ARTIFACTS, DATA, SHARED
from regional.build_words import SLR35, fold, held_out
from whisper.inhouse_pace import flac_bytes, post_analyze

SPEECHOCEAN = DATA / "speechocean762" / "export" / "speechocean762"
JAVANESE_ZIPS = sorted((DATA / "openslr_javanese" / "slr35").glob("asr_javanese_*.zip"))
CACHE = DATA / "clarity"
OUT = ARTIFACTS / "clarity" / "clarity.json"
RUBRIC = SHARED / "rubric.json"

UNCLEAR_ACCURACY = 3
POOR_UTTERANCE = 4
CONFIDENCE_GRID = tuple(round(x, 2) for x in np.arange(0.05, 0.96, 0.05))
IDEAL_QUANTILE = 0.9
WORD = re.compile(r"[a-z0-9']+")
EDGE = re.compile(r"^[^\w\[\]]+|[^\w\[\]]+$")


def norm(text: str) -> str:
    return "".join(WORD.findall(text.lower()))


def cached(name: str) -> dict[str, dict]:
    path = CACHE / f"{name}.jsonl"
    if not path.exists():
        return {}
    rows = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line]
    return {r["id"]: r for r in rows}


def append(name: str, row: dict) -> None:
    CACHE.mkdir(parents=True, exist_ok=True)
    with open(CACHE / f"{name}.jsonl", "a", encoding="utf-8") as f:
        f.write(json.dumps(row, ensure_ascii=False) + "\n")


def word_rows(metrics: dict) -> list[dict]:
    return [
        {"text": w["text"], "confidence": w["confidence"], "regional": w["regional"]}
        for w in metrics["words"]
    ]


def align(reference: list[str], hypothesis: list[dict]) -> list[float]:
    ref = [norm(w) for w in reference]
    hyp = [norm(w["text"]) for w in hypothesis]
    out = [0.0] * len(ref)
    matcher = difflib.SequenceMatcher(a=ref, b=hyp, autojunk=False)
    for tag, a1, a2, b1, b2 in matcher.get_opcodes():
        if tag in ("equal", "replace"):
            for k in range(min(a2 - a1, b2 - b1)):
                out[a1 + k] = hypothesis[b1 + k]["confidence"]
    return out


def speechocean_utterances(limit: int) -> list[str]:
    lines = (SPEECHOCEAN / "test" / "wav.scp").read_text(encoding="utf-8").splitlines()
    ids = [line.split()[0] for line in lines if line.strip()]
    step = max(1, len(ids) // limit)
    return ids[::step][:limit]


def run_speechocean(url: str, limit: int) -> list[dict]:
    scores = json.loads((SPEECHOCEAN / "resource" / "scores.json").read_text(encoding="utf-8"))
    paths = dict(
        line.split()
        for line in (SPEECHOCEAN / "test" / "wav.scp").read_text(encoding="utf-8").splitlines()
        if line.strip()
    )
    done = cached("speechocean")
    rows = []
    for n, utt in enumerate(speechocean_utterances(limit), 1):
        if utt not in done:
            audio = (SPEECHOCEAN / paths[utt]).read_bytes()
            metrics = post_analyze(url, audio, "en")
            done[utt] = {"id": utt, "words": word_rows(metrics)}
            append("speechocean", done[utt])
            if n % 50 == 0:
                print(f"  speechocean {n}/{limit}", flush=True)
        ref = scores[utt]
        confidences = align([w["text"] for w in ref["words"]], done[utt]["words"])
        rows.append(
            {
                "id": utt,
                "utterance_accuracy": ref["accuracy"],
                "words": [
                    {"accuracy": w["accuracy"], "confidence": c}
                    for w, c in zip(ref["words"], confidences, strict=True)
                ],
            }
        )
    return rows


def javanese_clips(limit: int) -> list[tuple[str, str, str]]:
    with open(SLR35, encoding="utf-8", newline="") as f:
        meta = {
            row[0]: (row[1], row[2])
            for row in csv.reader(f, delimiter="\t", quoting=csv.QUOTE_NONE)
            if len(row) >= 3
        }
    clips = []
    for path in JAVANESE_ZIPS:
        with zipfile.ZipFile(path) as z:
            for name in z.namelist():
                utt = Path(name).stem
                if name.endswith(".flac") and utt in meta and held_out(meta[utt][0]):
                    clips.append((str(path), name, utt))
    step = max(1, len(clips) // limit)
    return clips[::step][:limit]


def run_javanese(url: str, limit: int) -> list[dict]:
    done = cached("javanese")
    for n, (archive, name, utt) in enumerate(javanese_clips(limit), 1):
        if utt in done:
            continue
        with zipfile.ZipFile(archive) as z:
            audio = z.read(name)
        metrics = post_analyze(url, audio, "id")
        done[utt] = {"id": utt, "words": word_rows(metrics)}
        append("javanese", done[utt])
        if n % 20 == 0:
            print(f"  javanese {n}/{limit}", flush=True)
    return list(done.values())


def run_inhouse(url: str, per_session: int) -> list[dict]:
    from faster_whisper.audio import decode_audio

    from inhouse.inventory import read_inventory
    from whisper.audio import SR
    from whisper.inhouse_segments import RAW

    done = cached("inhouse")
    taken: dict[tuple[str, str], int] = {}
    for entry in read_inventory():
        if entry["part"] != "B":
            continue
        key = (f"{entry['person']}_{entry.get('session', '')}", entry["language"])
        if taken.get(key, 0) >= per_session:
            continue
        taken[key] = taken.get(key, 0) + 1
        answer = Path(entry["file"]).stem
        if answer in done:
            continue
        audio = decode_audio(str(RAW / entry["file"]), sampling_rate=SR)
        metrics = post_analyze(url, flac_bytes(audio), entry["language"])
        done[answer] = {
            "id": answer,
            "person": entry["person"],
            "language": entry["language"],
            "words": word_rows(metrics),
        }
        append("inhouse", done[answer])
        print(f"  inhouse {answer}", flush=True)
    return list(done.values())


def prf(y: np.ndarray, pred: np.ndarray) -> dict:
    tp, fp, fn = np.sum(y & pred), np.sum(~y & pred), np.sum(y & ~pred)
    precision = float(tp / (tp + fp)) if tp + fp else 0.0
    recall = float(tp / (tp + fn)) if tp + fn else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    return {"precision": round(precision, 3), "recall": round(recall, 3), "f1": round(f1, 3)}


def auc(y: np.ndarray, score: np.ndarray) -> float:
    order = np.argsort(score)
    ranks = np.empty(len(score))
    ranks[order] = np.arange(1, len(score) + 1)
    positives = y.sum()
    negatives = len(y) - positives
    return float((ranks[y].sum() - positives * (positives + 1) / 2) / (positives * negatives))


def unclear_pct(confidences: list[float], cutoff: float) -> float:
    return 100 * sum(c < cutoff for c in confidences) / len(confidences) if confidences else 0.0


def regional_words() -> frozenset[str]:
    return frozenset(
        json.loads((SHARED / "regional-words.json").read_text(encoding="utf-8"))["words"]
    )


def is_regional(text: str, words: frozenset[str]) -> bool:
    return fold(EDGE.sub("", text.strip())) in words


def regional_pct(words: list[dict], listed: frozenset[str] | None = None) -> float:
    if not words:
        return 0.0
    if listed is None:
        return 100 * sum(w["regional"] for w in words) / len(words)
    return 100 * sum(is_regional(w["text"], listed) for w in words) / len(words)


def summarise(speechocean: list[dict], javanese: list[dict], inhouse: list[dict]) -> dict:
    words = [w for r in speechocean for w in r["words"]]
    y = np.array([w["accuracy"] <= UNCLEAR_ACCURACY for w in words])
    confidence = np.array([w["confidence"] for w in words])
    grid = {str(t): prf(y, confidence < t) for t in CONFIDENCE_GRID}
    cutoff = float(max(CONFIDENCE_GRID, key=lambda t: grid[str(t)]["f1"]))
    team = [unclear_pct([w["confidence"] for w in r["words"]], cutoff) for r in inhouse]
    poor = [
        unclear_pct([w["confidence"] for w in r["words"]], cutoff)
        for r in speechocean
        if r["utterance_accuracy"] <= POOR_UTTERANCE
    ]
    ideal = float(np.quantile(team, IDEAL_QUANTILE)) if team else 0.0
    zero = float(np.median(poor)) if poor else 100.0
    listed = regional_words()
    team_regional = [regional_pct(r["words"], listed) for r in inhouse]
    javanese_regional = [regional_pct(r["words"], listed) for r in javanese]
    return {
        "articulation": {
            "unclear_definition": f"speechocean762 expert word accuracy <= {UNCLEAR_ACCURACY}",
            "words": int(len(words)),
            "unclear_words": int(y.sum()),
            "auc_low_confidence": round(auc(y, -confidence), 3),
            "min_confidence": cutoff,
            "at_cutoff": grid[str(cutoff)],
            "grid": grid,
            "team_unclear_pct": {
                "answers": len(team),
                "median": round(float(np.median(team)), 2) if team else None,
                "p90": round(ideal, 2),
            },
            "poor_utterances_unclear_pct": {
                "definition": f"speechocean762 utterance accuracy <= {POOR_UTTERANCE}",
                "utterances": len(poor),
                "median": round(zero, 2),
            },
            "band": {"idealMaxPct": round(ideal, 1), "zeroPct": round(max(zero, ideal + 5), 1)},
        },
        "regional": {
            "javanese_clips": len(javanese),
            "javanese_clips_with_a_flag": round(
                float(np.mean([p > 0 for p in javanese_regional])), 3
            )
            if javanese
            else None,
            "javanese_regional_pct_median": round(float(np.median(javanese_regional)), 1)
            if javanese
            else None,
            "team_answers": len(inhouse),
            "team_answers_with_a_flag": round(float(np.mean([p > 0 for p in team_regional])), 3)
            if inhouse
            else None,
            "team_regional_pct_max": round(float(max(team_regional)), 2) if inhouse else None,
        },
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://127.0.0.1:8000/analyze")
    ap.add_argument("--speechocean", type=int, default=500)
    ap.add_argument("--javanese", type=int, default=60)
    ap.add_argument("--inhouse-per-session", type=int, default=2)
    args = ap.parse_args()
    javanese = run_javanese(args.url, args.javanese)
    speechocean = run_speechocean(args.url, args.speechocean)
    inhouse = run_inhouse(args.url, args.inhouse_per_session)
    result = summarise(speechocean, javanese, inhouse)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    shown = {k: v for k, v in result["articulation"].items() if k != "grid"}
    print(json.dumps({"articulation": shown, "regional": result["regional"]}, indent=2))


if __name__ == "__main__":
    main()
