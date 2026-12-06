import json
from collections import Counter

import numpy as np

from common.paths import ARTIFACTS, DATA, REPO_ROOT
from report import CALIB, _datasets, _load, _num

OUT = REPO_ROOT / "docs" / "model-report-v1.md"
AUTOLABEL = DATA / "inhouse" / "derived" / "autolabel_summary.json"
FROZEN = CALIB / "v1_4p"


def _folds(folds: list[dict]) -> str:
    return ", ".join(f"{f['held_out']} {_num(f['test']['f1'], 2)}" for f in folds)


def _mean_of(folds: list[dict], people: list[str]) -> float | None:
    values = [f["test"]["f1"] for f in folds if f["held_out"] in people]
    return float(np.mean(values)) if values else None


def _words(n: int) -> str:
    return {4: "four", 6: "six", 7: "seven"}.get(n, str(n))


def data_section(inhouse: dict) -> list[str]:
    d = inhouse["data"]
    n = len(d["people"])
    return [
        "## Data",
        "",
        f"- {n} team members ({', '.join(d['people'])}), {len(d['sessions'])} sessions, "
        "recorded on their own devices with camera effects off and consent v1.0 (analysis, "
        "model training).",
        "- Part A: 10 behaviour clips of about 30 s per session. Part B: interview answers "
        "of 1 to 1.5 min in Indonesian and English. p06 and p07 recorded Part A only.",
        f"- {d['frames']:,} frames sampled at 5 fps with a face found; MediaPipe Face "
        "Landmarker and YOLO26n-pose features extracted once and shared by every model.",
        f"- Baseline: {d['baseline']}. Sessions without answers use the first 2 s of their "
        "`upright` clip instead, and those frames are never scored.",
        "- p06's `upright` file holds the looking-away behaviour after its first seconds, so "
        "its frames from 7 s on are scored as `looking_away` and its first 2 s are only the "
        "baseline.",
        f"- Evaluation: leave one person out (LOPO). Each number is the mean over the "
        f"{_words(n)} held-out people; nothing about the held-out person is used to pick "
        "constants, weights or thresholds.",
        "",
    ]


def face_section(inhouse: dict) -> list[str]:
    e, s, g = inhouse["eye_contact"], inhouse["smile"], inhouse["gaze_down"]
    p = e["params"]
    return [
        "## Eye contact, smile and gaze down",
        "",
        "| Signal | v0 F1 | v1 LOPO F1 | Per held-out person (v1) |",
        "|---|---|---|---|",
        f"| Eye contact | {_num(e['v0_lopo_f1'])} | **{_num(e['lopo_f1'])}** "
        f"| {_folds(e['folds'])} |",
        f"| Smile (relative to baseline) | {_num(s['v0_threshold_all_people']['f1'])} "
        f"| **{_num(s['smile_rel']['lopo_f1'])}** | {_folds(s['smile_rel']['folds'])} |",
        f"| Gaze down (notes on the desk) | — | **{_num(g['lopo_f1'])}** | {_folds(g['folds'])} |",
        "",
        "- v0 constants are fixed, so their F1 is measured on every person.",
        f"- **Eye contact**: kX {p['kX']:.1f}, kY {p['kY']:.1f}, tolerance "
        f"{p['toleranceDeg']} deg, chosen on consented team recordings instead of Columbia "
        "Gaze. Positives are the `upright` and `smile` clips, negatives `looking_away`.",
        f"- **Smile**: the score minus the person's calibration baseline, threshold "
        f"{s['smile_rel']['threshold']:.4f} ({s['smile_rel']['threshold_rule']}). Ranking is "
        f"fair (LOPO AUC {_num(s['smile_rel']['lopo_auc'])}) but the F1 is held down by the "
        "strict false-positive cap and by frames inside smile clips with no smile. Smile "
        "stays feedback only and is not in the overall score (BR-09).",
        f"- **Gaze down**: pitch below the baseline by {g['params']['angleDeg']:g} deg or more "
        f"in at least {g['params']['minFraction']:.0%} of the frames of the last "
        f"{g['params']['windowS']:g} s. It misses people who read by moving only their eyes.",
        "",
    ]


def holdout_section(inhouse: dict, posture: dict, lopo: dict | None) -> list[str]:
    rules = _load(CALIB / "holdout_v1.json")
    detector = _load(ARTIFACTS / "yolo" / "v1_holdout.json")
    frozen = _load(FROZEN / "inhouse.json")
    if not (rules and frozen):
        return []
    new = rules["held_out_people"]
    everyone = len(inhouse["data"]["people"])
    seen = rules["frozen_people"]
    lines = [
        f"## Test on people the first models never saw ({', '.join(new)})",
        "",
        f"The first v1 was fitted on {', '.join(seen)} only. Before refitting, its frozen "
        f"constants, pose rules and detector were scored on {', '.join(new)}. This is the "
        "most honest number for a new user. The last column is the refit: each of these "
        "people held out from a model fitted on everyone else.",
        "",
        f"| Signal | LOPO on {_words(len(seen))} people | Frozen v1 on the new people "
        f"| Refit, LOPO on the new people | Refit, LOPO on all {_words(everyone)} |",
        "|---|---|---|---|---|",
    ]
    refit_face = {
        "eye_contact": inhouse["eye_contact"],
        "smile": inhouse["smile"]["smile_rel"],
        "gaze_down": inhouse["gaze_down"],
    }
    for name, r in rules["face"].items():
        f = refit_face[name]
        lines.append(
            f"| {name.replace('_', ' ')} | {_num(r['frozen_lopo_f1'])} | **{_num(r['mean_f1'])}** "
            f"| {_num(_mean_of(f['folds'], new))} | {_num(f['lopo_f1'])} |"
        )
    for name, r in rules["posture"].items():
        f = posture["behaviours"][name]
        lines.append(
            f"| {name} (pose rule) | {_num(r['frozen_lopo_f1'])} | **{_num(r['mean_f1'])}** "
            f"| {_num(_mean_of(f['folds'], new))} | {_num(f['lopo_f1'])} |"
        )
    if detector and lopo:
        frozen_lopo = _load(FROZEN / "v1_lopo.json")
        for name, r in detector["summary"].items():
            folds = [
                {"held_out": f["held_out"], "test": f["frames_held_out"]["v1"][name]}
                for f in lopo["folds"]
            ]
            old = frozen_lopo["summary"][name]["detector_v1_lopo_f1"] if frozen_lopo else None
            lines.append(
                f"| {name} (detector) | {_num(old)} | **{_num(r['v1'])}** "
                f"| {_num(_mean_of(folds, new))} "
                f"| {_num(lopo['summary'][name]['detector_v1_lopo_f1'])} |"
            )
    return [*lines, ""]


def posture_section(posture: dict, lopo: dict | None) -> list[str]:
    lines = [
        "## Behaviours: pose rule against detector",
        "",
        "The pose rule is a per-behaviour logistic model on calibration-relative face and "
        "YOLO26n-pose features, smoothed over a few frames, with weights exported to "
        "`shared/thresholds.json` so the browser runs the same rule. The detector is YOLO26n "
        "fine-tuned from v0. Frame F1 is after the same smoothing for both.",
        "",
        "| Behaviour | Pose rule LOPO F1 | Pose rule AUC | Detector v0 F1 | Detector v1 F1 "
        "| Shipped |",
        "|---|---|---|---|---|---|",
    ]
    for name, b in posture["behaviours"].items():
        d = lopo["summary"].get(name, {}) if lopo else {}
        lines.append(
            f"| {name} | {_num(b['lopo_f1'])} | {_num(b['lopo_auc'])} "
            f"| {_num(d.get('detector_v0_lopo_f1'))} | {_num(d.get('detector_v1_lopo_f1'))} "
            f"| {d.get('use', 'pose_rule').replace('_', ' ')} |"
        )
    return [*lines, ""]


def detector_section(lopo: dict | None, people: int) -> list[str]:
    m = _load(ARTIFACTS / "yolo" / "v1" / "metrics.json")
    lines = ["## Behaviour detector v1 (YOLO26n)", ""]
    if not (lopo and m):
        return [*lines, "_Not trained yet._", ""]
    s = lopo["settings"]
    detector_classes = [b for b, v in lopo["summary"].items() if v["use"] == "detector"]
    lines += [
        f"Fine-tuned from v0 with the first {s['freeze']} layers frozen, lr0 {s['lr0']}, on "
        "auto-labelled in-house frames plus a replay sample of the v0 training data. The "
        f"final model is trained on all {_words(people)} people for {m['epochs']} epochs (the "
        "mean best epoch of the LOPO folds).",
        "",
        "| Held-out person | Best epoch | v0 mAP50 | v1 mAP50 | v1 mAP50 on v0 test_rf |",
        "|---|---|---|---|---|",
    ]
    for f in lopo["folds"]:
        lines.append(
            f"| {f['held_out']} | {f['best_epoch']} | {_num(f['map_held_out']['v0']['mAP50'])} "
            f"| {_num(f['map_held_out']['v1']['mAP50'])} "
            f"| {_num(f['forgetting_test_rf']['mAP50'])} |"
        )
    lines += [
        "",
        "Forgetting check on the v0 test set (public Roboflow images, no reading_notes):",
        "",
        "| Class | v0 mAP50 | v1 mAP50 |",
        "|---|---|---|",
    ]
    for c, r in m["v0_test_rf"]["per_class"].items():
        v1 = m["test_rf"]["per_class"].get(c, {})
        lines.append(f"| {c} | {_num(r['mAP50'])} | {_num(v1.get('mAP50'))} |")
    used = ", ".join(f"`{c}`" for c in detector_classes) or "no class"
    lines += [
        f"| all | {_num(m['v0_test_rf']['mAP50'])} | {_num(m['test_rf']['mAP50'])} |",
        "",
        f"The app takes {used} from the detector and every other behaviour from the pose "
        "rules, whichever has the better LOPO F1.",
    ]
    parity = _load(ARTIFACTS / "yolo" / "v1" / "onnx_parity.json")
    if parity:
        lines += [
            "",
            f"ONNX export parity: **{'pass' if parity['pass'] else 'FAIL'}**: "
            f"{parity['matched_in_onnx_iou>=0.9']}/{parity['pt_detections']} PyTorch detections "
            f"matched in ONNX (IoU >= 0.9) on {parity['images']} labelled images; max "
            f"confidence difference {parity['max_conf_diff']:.3f}.",
        ]
    auto = _load(AUTOLABEL)
    if auto:
        kept = Counter()
        for key, n in auto["kept"].items():
            kept[key.split(":")[1]] += n
        lines += [
            "",
            "Auto-labelled frames (the clip name is the label; a frame is kept only when the "
            "pose rule agrees and a box can be built): "
            + ", ".join(f"{k} {n:,}" for k, n in sorted(kept.items()))
            + ".",
        ]
    lines += [
        "",
        "Training data:",
        "",
        *_datasets(_load(ARTIFACTS / "yolo" / "v1" / "datasets.json")),
    ]
    return [*lines, ""]


def speech_section() -> list[str]:
    m = _load(ARTIFACTS / "whisper" / "inhouse_metrics.json")
    lines = ["## Filler-aware Whisper on real speech", ""]
    if not m:
        return [
            *lines,
            "_Waiting for the corrected transcripts._ The answers and Part A clips are cut at "
            "pauses into segments of 25 s or less, drafted with Whisper v0, and each person "
            "corrects their own drafts. The real Indonesian filler F1 and WER, and the "
            "decision on Whisper v1, will be added here.",
            "",
        ]
    service = m.get("service")
    if not service:
        return [*lines, "```json", json.dumps(m.get("summary", m), indent=2), "```", ""]
    people = m.get("people", [])
    groups = [("all", "All"), ("language:id", "Indonesian"), ("language:en", "English")]
    rows = []
    for key, label in groups:
        g = service.get(key)
        if not g:
            continue
        f = g["fillers"]["all"]
        rows.append(
            f"| {label} | {g['n']} | {f['support']} | **{_num(f['f1'])}** | "
            f"{_num(f['precision'])} | {_num(f['recall'])} | {_num(g['wer'])} |"
        )
    per_filler = [
        f"{name} F1 {_num(s['f1'])} ({s['support']})"
        for name, s in service["all"]["fillers"].items()
        if name != "all" and s["support"]
    ]
    return [
        *lines,
        f"Measured on {m['segments']} segments of {', '.join(people)}'s answers and Part A "
        "clips that the speaker corrected by hand into verbatim transcripts, fillers "
        "included. The segments run through the same path as the speech service: Silero VAD with "
        "the settings in `shared/speech.json`, Whisper v0 (fine-tuned large-v3-turbo, "
        "CTranslate2 int8) with the shipped `suppress_tokens.json`, then the filler "
        "normaliser.",
        "",
        "| Segments | n | Fillers | Filler F1 | Precision | Recall | WER |",
        "|---|---|---|---|---|---|---|",
        *rows,
        "",
        f"Per filler: {', '.join(per_filler)}. No `um` was spoken in these segments, so it is "
        f"not measured. Drawn-out fillers such as `eeee` found by the service: "
        f"{m.get('drawn_out_fillers_in_service', 0)}.",
        "",
        "- The service finds about 9 in 10 fillers, and about 8 in 10 of the fillers it "
        "reports are real. Precision is lower in Indonesian than in English.",
        "- The drafts the speaker corrected were also written by Whisper v0, so comparing "
        "those drafts with the corrections would only count the corrections. The numbers "
        "above come from a separate pass through the service settings instead.",
        "- Whisper v1 was not trained. One person's corrected answers are too few to fine-tune "
        "on without overfitting to one voice, so the app keeps v0.",
        "",
    ]


def main() -> None:
    inhouse = _load(CALIB / "inhouse.json")
    posture = _load(CALIB / "inhouse_posture.json")
    lopo = _load(ARTIFACTS / "yolo" / "v1_lopo.json")
    people = len(inhouse["data"]["people"])
    lines = [
        "# EchoCV model report v1",
        "",
        "*Generated by `ml/report_v1.py` from the metrics files in `ml/artifacts/` and "
        "`ml/calibration/results/`.*",
        "",
        "v1 adds the team's own laptop-webcam recordings to the public data used by v0 "
        "(`docs/model-report-v0.md`). Every number below is measured on a person the model "
        "did not see.",
        "",
        *data_section(inhouse),
        *holdout_section(inhouse, posture, lopo),
        *face_section(inhouse),
        *posture_section(posture, lopo),
        *detector_section(lopo, people),
        *speech_section(),
        "## Known gaps",
        "",
        f"- **{_words(people).capitalize()} people only**, all team members, so the numbers "
        "are likely optimistic. The frozen test above shows how much: the pose rules for "
        "arms_crossed, slouching and reading_notes lost a lot on new people.",
        "- **Loose paper notes are not detected.** The object signal only knows books and "
        "phones (COCO classes), so a person holding loose paper gets no reading_notes frames "
        "from auto-labelling, and the detector cannot learn it. Labelling a few hundred of "
        "those frames by hand would close this.",
        "- **Slouching is weak.** People slouch in different directions and laptop webcams "
        "show little of the torso; some slouching clips look almost upright.",
        "- **arms_crossed** depends on the arms being in frame; with a close webcam only the "
        "upper chest shows.",
        "- **Gaze down** misses people who look down with their eyes but not their head.",
        "- **The smile threshold follows the strictest training person.** The cap keeps false "
        "smiles at 2% or less for every training person, so one person with a high neutral "
        "score raises it for everyone.",
        "- **Clip labels are noisy.** Every frame of a clip gets the clip's label, including "
        "frames where the behaviour pauses.",
        "- **Filler detection is measured on one person.** Only p01's segments are corrected "
        "so far; the drafts for the other six people are ready in `ml/data/inhouse/review/` "
        "and each person corrects their own.",
        "- **The browser runs every vision model with ONNX Runtime Web** (WebGPU, with a WASM "
        "fallback on a background thread). The LiteRT (.tflite) path planned in the "
        "architecture was not needed, so detector v1 has no LiteRT export.",
        "",
    ]
    OUT.write_text("\n".join(lines), encoding="utf-8")
    print("wrote", OUT)


if __name__ == "__main__":
    main()
