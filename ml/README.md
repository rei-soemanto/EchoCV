# ml/

Training and calibration for EchoCV v0 and v1. Python 3.12, managed with uv. Everything runs locally on
the RTX 3050 Ti (4 GB); only the LiteRT export needs Colab. Datasets, weights and base models never
go in git (`ml/data/`, `ml/artifacts/`, `ml/.cache/` are ignored).

| Folder | What | Where it runs |
|---|---|---|
| `data/` | Download scripts (`python -m data.download_*`); downloaded data lands next to them | Local |
| `yolo/` | Behaviour detector: COCO pose rules, dataset builder, preview sheets, train, evaluate, ONNX export | Local GPU; `export_litert.ipynb` in Colab |
| `whisper/` | Filler fine-tune: filler bank, synthetic Indonesian fillers, manifests, LoRA training, evaluation, CTranslate2 conversion | Local GPU (decoder-only LoRA fits in 4 GB) |
| `calibration/` | Eye-contact and smile thresholds with MediaPipe (its own uv project: mediapipe's OpenCV clashes with ultralytics') | Local CPU |
| `clothing/` | Formal or casual clothing classifier: upper-body crops from the Roboflow Clothing Style set, training, ONNX export into `shared/vision-models.json` | Local GPU |
| `common/` | Paths, resumable downloads, dataset provenance (`datasets.json` next to every model) | — |

Since 30 Nov 2026 training data may also use non-commercial and research-only licences, such as
Columbia Gaze and MPIIFaceGaze. Follow each dataset's terms, keep datasets in git-ignored `data/`,
and record every dataset a model used in its `datasets.json` (see `common/provenance.py`), so a
commercial version can later be retrained on commercially safe data only.

## Run order

All commands run from `ml/` unless noted.

```bash
uv sync                                         # CUDA torch (~3 GB) on first run
uv run pytest && uv run ruff check

# 1. Downloads (put ROBOFLOW_API_KEY=... in ml/.env first)
uv run python -m data.download_speech           # FLEURS id, DisfluencySpeech, turbo, AMI (~10 GB)
uv run python -m data.download_coco             # COCO keypoints + selected images
uv run python -m data.download_roboflow         # CC BY 4.0 seed sets
uv run python -m data.download_calibration      # GENKI-4K, MPIIFaceGaze, face_landmarker.task
#   Columbia Gaze needs an e-mail form: download columbia_gaze_data_set.zip manually into
#   data/columbia_gaze/ and rerun download_calibration to extract it.

# 2. Behaviour detector
uv run python -m yolo.build_dataset             # after writing yolo/class_map.yaml
uv run python -m yolo.preview                   # check data/behaviour/preview/*.jpg
uv run python -m yolo.train --variant A         # Roboflow only (~4 h)
uv run python -m yolo.train --variant B         # Roboflow + COCO-derived
uv run python -m yolo.evaluate                  # picks A or B -> artifacts/yolo/v0/
uv run python -m yolo.export                    # ONNX + parity check

# 3. Whisper filler model
uv run python -m whisper.filler_bank
uv run python -m whisper.synth_id               # GPU word timestamps, then synthesis
uv run python -m whisper.prepare_data
uv run python -m whisper.evaluate --model base  # baseline
uv run python -m whisper.train_lora --smoke     # VRAM check
uv run python -m whisper.train_lora             # resumes from artifacts/whisper/v0/lora_last
uv run python -m whisper.select_checkpoint      # best filler F1 within the WER guard -> lora/
uv run python -m whisper.evaluate --model lora
uv run python -m whisper.merge_and_convert      # CTranslate2 int8 + parity check

# 4. Thresholds (from ml/calibration/)
uv run python -m calib.smile
uv run python -m calib.eye_contact
uv run python -m calib.export_thresholds        # -> shared/thresholds.json

# 5. Report (from ml/)
uv run python report.py                         # -> docs/model-report-v0.md
```

## Filler evaluation on the team's answers

Scores fillers and word error rate against the hand-corrected in-house transcripts (rows marked
`checked` after `whisper.inhouse_review`), for the v0 drafts and, with `--service`, for the speech
service's own decoding settings from `shared/speech.json`:

```bash
uv run python -m whisper.evaluate_inhouse --service --device cuda   # -> artifacts/whisper/inhouse_metrics.json
```

## Clarity: articulation and regional language

The Javanese word list in `shared/regional-words.json` comes from OpenSLR 35 transcripts and the
NusaX lexicon (both CC BY-SA 4.0), held out by speaker and checked for false alarms on FLEURS
Indonesian and the team's corrected transcripts. The articulation cut-off and clarity bands in
`shared/rubric.json` (`clarity`) come from speechocean762 expert word scores and the team's answers,
sent through the speech service:

```bash
uv run python -m regional.build_words          # -> shared/regional-words.json, artifacts/regional/words.json
cd ../services/speech && uv run uvicorn app.main:app &   # the calibration calls /analyze on :8000
cd ../../ml && uv run python -m clarity.calibrate         # -> artifacts/clarity/clarity.json (cache in data/clarity/)
## CPU fallback input size

Speed and accuracy of the browser YOLO models at smaller input sizes on the in-house frames, one CPU
thread like ONNX Runtime Web's CPU fallback; the chosen size is `cpuFallback.inputSize` in
`shared/session.json`:

```bash
uv run python -m yolo.low_end_check            # -> artifacts/yolo/low_end_check.json
```

## Calibration environment checks

Busy background and glasses glare cut-offs for the device check, measured on the in-house frames
(fill the `glasses` column in `data/inhouse/sessions.csv` first), plus eye-contact accuracy with
and without glasses:

```bash
cd calibration
uv run python -m calib.environment             # -> results/environment.json
uv run python -m calib.glasses_eye_contact     # -> results/glasses_eye_contact.json
uv run python -m calib.export_thresholds       # -> shared/thresholds.json (environment section)
```

## Clothing feedback

```bash
uv run python -m clothing.build_dataset   # Roboflow Clothing Style -> data/clothing/cls (Other dropped)
uv run python -m clothing.train           # yolo26n-cls, about 5 min -> artifacts/clothing/v1
uv run python -m clothing.export          # ONNX + parity -> apps/web/public/models, shared/vision-models.json
uv run python -m hub.push_models          # upload before merging, so the web build can pull it
```

`uv run python -m data.download_roboflow` fetches `rf_clothing_style` (needs `ROBOFLOW_API_KEY` in `ml/.env`; workspace
`fluxblazesu2022`, project `clothing-style-hoyb3`). The result is feedback only and never scored.

## v1: team recordings

Recordings go in `data/inhouse/raw/` with the file names from `docs/data-collection-protocol.md`.
Every number is leave one person out; the final model or constants use everyone. A clip recorded
under the wrong name is fixed in `data/inhouse/relabel.csv` (`stem,start,end,clip`; an empty clip
drops those seconds), which every step reads.

When new people arrive, score the frozen models on them before refitting (copy the current
`calibration/results/inhouse*.json` and `artifacts/yolo/v1_lopo.json` into
`calibration/results/v1_4p/` first):

```bash
cd calibration && uv run python -m calib.inhouse_holdout && cd ..   # -> results/holdout_v1.json
uv run python -m inhouse.evaluate_lopo --holdout p05,p06,p07 --weights artifacts/yolo/v1_4p/best.pt
```

Then refit with a new run prefix so old folds are not reused (`--prefix v1_lopo7`).

```bash
uv run python -m inhouse.inventory              # -> data/inhouse/inventory.csv, flags
uv run python -m inhouse.extract_pose           # GPU: frames + YOLO26n-pose + objects
cd calibration
uv run python -m calib.inhouse_face             # MediaPipe face features on the same frames
uv run python -m calib.inhouse_calibrate        # eye contact, smile, gaze down
uv run python -m calib.inhouse_posture          # pose rules -> derived/behaviour_scores.csv
cd ..
uv run python -m inhouse.autolabel              # check derived/contact/*.jpg; bad frames -> reject.txt
uv run python -m inhouse.evaluate_lopo --prefix v1_lopo7   # GPU: one fold per person + final -> artifacts/yolo/v1/
uv run python -m yolo.export --version v1       # ONNX + parity check
YOLO_AUTOINSTALL=false uv run python -m yolo.export_browser   # pose, objects, detector -> apps/web/public/models
uv run python -m hub.push_models                # private HF repo; rewrites shared/model-hub.json (HF_TOKEN with write access in ml/.env)
uv run python -m whisper.inhouse_pace           # needs services/speech running on :8000 -> calibration/results/inhouse_pace.json
uv run python -m whisper.decoding_check --device cpu   # live decoding settings vs checked answers -> artifacts/whisper/decoding_check.json
cd calibration && uv run python -m calib.export_thresholds && uv run python -m calib.export_face_fixture && uv run python -m calib.export_posture_fixture && cd ..   # browser parity fixtures: apps/web/tests/unit/vision
cd calibration && uv run python -m calib.inhouse_scoring && uv run python -m calib.export_scoring && cd ..   # score bands -> a supabase/migrations file for scoring_bands
uv run python report_v1.py                      # -> docs/model-report-v1.md
```

`whisper.inhouse_pace` sends every Part B answer through the speech service's `/analyze` and keeps
only the numbers (no transcripts): pace, filler and long-pause counts, pitch, volume and the number of
mixed-language words. `calib.export_scoring` turns these and the per-answer eye contact and behaviour
time from `calib.inhouse_scoring` into the 0 to 100 score bands, written as a migration that updates
the `scoring_bands` table read by the reports API. Bump `VERSION` and `MIGRATION` before exporting
new bands so the old migration is never rewritten.
Answers already measured are reused, so delete the file to measure again after a speech model change.

Run `hub.push_models` again after every browser export or Whisper conversion, and commit the new
`shared/model-hub.json` with the new `shared/vision-models.json`: teammates pull exactly the revision
and checksums listed there.

Run GPU jobs one at a time: on the 4 GB card a second CUDA process spills into shared system
memory and both slow to a crawl (or crash).
