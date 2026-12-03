import argparse
import json
from collections import defaultdict

from common.paths import ARTIFACTS, SHARED
from whisper.audio import load
from whisper.evaluate import V0
from whisper.infer import score
from whisper.inhouse_draft import TRANSCRIPTS, model_language, read_tsv
from whisper.inhouse_segments import INHOUSE, read_segments
from whisper.normalize import DRAWN_OUT

OUT = ARTIFACTS / "whisper" / "inhouse_metrics.json"


def checked_rows() -> list[dict]:
    meta = {(r["stem"], int(r["seg"])): r for r in read_segments()}
    rows = []
    for tsv in sorted(TRANSCRIPTS.glob("*.tsv")):
        for r in read_tsv(tsv):
            if r.get("checked") != "yes":
                continue
            m = meta[(tsv.stem, int(r["seg"]))]
            rows.append(
                {
                    "audio": str(INHOUSE / m["audio"]),
                    "text": r["verbatim"],
                    "draft": r["draft"],
                    "language": m["language"] or "id",
                    "person": m["person"],
                    "part": m["part"],
                    "stem": tsv.stem,
                }
            )
    return rows


def grouped(rows: list[dict], hyps: list[str]) -> dict:
    groups: dict[str, list[int]] = defaultdict(list)
    for i, r in enumerate(rows):
        for key in ("all", f"language:{r['language']}", f"person:{r['person']}"):
            groups[key].append(i)
    return {
        k: score([rows[i] for i in idx], [hyps[i] for i in idx])
        for k, idx in sorted(groups.items())
    }


def transcribe_stock(rows: list[dict], device: str) -> list[str]:
    from faster_whisper import WhisperModel

    compute = "int8_float16" if device == "cuda" else "int8"
    model = WhisperModel("large-v3-turbo", device=device, compute_type=compute)
    out = []
    for r in rows:
        parts, _ = model.transcribe(
            load(r["audio"]),
            language=model_language(r["language"]),
            condition_on_previous_text=False,
            without_timestamps=True,
            vad_filter=False,
            beam_size=1,
        )
        out.append(" ".join(p.text.strip() for p in parts).strip())
    return out


def transcribe_service(rows: list[dict], device: str) -> list[str]:
    from faster_whisper import WhisperModel
    from faster_whisper.vad import VadOptions

    speech = json.loads((SHARED / "speech.json").read_text(encoding="utf-8"))
    vad = speech["vad"]
    options = VadOptions(
        threshold=vad["threshold"],
        min_speech_duration_ms=vad["minSpeechMs"],
        min_silence_duration_ms=vad["minSilenceMs"],
        speech_pad_ms=vad["speechPadMs"],
    )
    ct2 = V0 / "ct2"
    compute = "int8_float16" if device == "cuda" else "int8"
    model = WhisperModel(str(ct2), device=device, compute_type=compute)
    suppress = json.loads((ct2 / "suppress_tokens.json").read_text(encoding="utf-8"))
    out = []
    for n, r in enumerate(rows, 1):
        parts, _ = model.transcribe(
            load(r["audio"]),
            language=model_language(r["language"]),
            suppress_tokens=suppress,
            word_timestamps=True,
            condition_on_previous_text=False,
            vad_filter=True,
            vad_parameters=options,
            beam_size=speech["whisperBeamSize"],
        )
        out.append(" ".join(p.text.strip() for p in parts).strip())
        if n % 20 == 0:
            print(f"  service decoding {n}/{len(rows)}", flush=True)
    return out


def drawn_out_count(hyps: list[str]) -> int:
    return sum(1 for h in hyps for w in h.split() if DRAWN_OUT.fullmatch(w.strip(".,!?;:").lower()))


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--stock", action="store_true")
    ap.add_argument("--service", action="store_true")
    ap.add_argument("--device", default="cuda", choices=["cuda", "cpu"])
    args = ap.parse_args()
    rows = checked_rows()
    if not rows:
        raise SystemExit("no checked segments yet: import corrections with whisper.inhouse_review")
    report = {
        "segments": len(rows),
        "v0": grouped(rows, [r["draft"] for r in rows]),
    }
    report["people"] = sorted({r["person"] for r in rows})
    report["drawn_out_fillers_in_v0"] = drawn_out_count([r["draft"] for r in rows])
    if args.service:
        hyps = transcribe_service(rows, args.device)
        report["service"] = grouped(rows, hyps)
        report["drawn_out_fillers_in_service"] = drawn_out_count(hyps)
    if args.stock:
        report["stock"] = grouped(rows, transcribe_stock(rows, args.device))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    for name in ("v0", "service", "stock"):
        if name in report:
            for key, s in report[name].items():
                f = s["fillers"]["all"]
                print(
                    f"{name:5} {key:16} n={s['n']:4} filler F1 {f['f1']:.3f} "
                    f"(P {f['precision']:.3f} R {f['recall']:.3f}, {f['support']} fillers) "
                    f"WER {s['wer'] if s['wer'] is None else round(s['wer'], 3)}"
                )


if __name__ == "__main__":
    main()
