# EchoCV: final architecture

This document describes EchoCV as it was built and submitted. The first design, written before development started, is kept in [superpowers/specs/2026-10-06-echocv-architecture-design.md](superpowers/specs/2026-10-06-echocv-architecture-design.md); the last section lists what changed since then.

EchoCV is an AI interview coach. A user answers interview questions in Indonesian or English and gets practice feedback on how the answer was delivered (eye contact, smile, posture and gestures, filler words, pace, pauses, voice) and on its content (STAR structure, relevance, clarity). Scores are practice feedback, never hiring predictions.

All diagrams are Mermaid and render on GitHub.

## 1. System overview

```mermaid
flowchart LR
    subgraph Device["User's browser"]
        UI[Next.js pages]
        VIS[Vision models<br/>MediaPipe + ONNX Runtime Web]
        REC[Audio recorder]
    end

    subgraph Web["Web app (Next.js API routes)"]
        API[Sessions, uploads, reports,<br/>history, plans, privacy]
        SCORE[Scoring<br/>bands + rubric]
    end

    subgraph Supabase
        AUTH[Auth]
        DB[(Postgres<br/>row-level security)]
        STORE[(Private storage<br/>answer audio and videos)]
    end

    SPEECH[Speech service<br/>FastAPI on Cloud Run, Jakarta]
    LLM[Gemini 3.5 Flash<br/>paid tier]
    PAY[Midtrans Snap<br/>sandbox]
    HUB[(Hugging Face Hub<br/>private model repo)]

    UI --> API
    VIS -- numbers only --> API
    REC -- signed upload --> STORE
    API --> AUTH
    API --> DB
    API -- signed link --> SPEECH
    SPEECH -- downloads the recording --> STORE
    SPEECH -- speech and visual metrics --> API
    API -- transcript and question --> LLM
    API --> SCORE --> DB
    API --> PAY
    PAY -- signed notification --> API
    HUB -. models at build and deploy .-> VIS
    HUB -. models .-> SPEECH
```

| Part | What it does | Where it runs |
|---|---|---|
| Web app (`apps/web`) | Every page, the API routes, in-browser vision, scoring | Vercel, and the team's own server |
| Supabase (`supabase/`) | Sign-in, Postgres with row-level security, private storage | Supabase cloud |
| Speech service (`services/speech`) | Transcript with fillers, pauses, pace, pitch and volume; vision for uploaded videos | Google Cloud Run, Jakarta |
| Content scoring | STAR, relevance and clarity of an answer, with one strength and one improvement | Gemini API, paid tier |
| Payments | Plan checkout and payment notifications | Midtrans Snap sandbox |
| Models | Face, pose, object, behaviour and clothing models, and the fine-tuned Whisper model | Private Hugging Face repo, pinned by revision and SHA-256 |
| Shared contracts (`shared/`) | Rubric, labels, thresholds, settings, question bank and JSON Schemas used by both the web app and the speech service | In the repository |
| Model training (`ml/`) | Training, calibration and evaluation; produces the models and `shared/thresholds.json` | A team laptop with a 4 GB GPU |

## 2. Practice flows

### 2.1 Live mode

```mermaid
sequenceDiagram
    participant U as User
    participant B as Browser
    participant W as Web app API
    participant S as Supabase
    participant P as Speech service
    participant L as Gemini

    U->>B: Set up a session (field, role, level, question set, language)
    B->>W: POST /api/sessions
    W->>S: Check the plan quota, save the session and its questions
    U->>B: Device check: sound check and 5-second calibration
    loop Each question
        B->>B: 15 s to prepare, then record up to 3 minutes
        B->>B: Vision models measure eye contact, smile, posture and behaviours
        B->>S: Upload the answer audio with a signed link
        B->>W: Complete the upload with the visual numbers
        W->>P: POST /analyze with a signed link to the audio
        P-->>W: Speech metrics and transcript
        W->>S: Save the metrics with the answer
    end
    B->>W: Finish the session, then POST /api/reports
    W->>L: Transcript and question for each answer
    L-->>W: STAR, relevance, clarity, one strength, one improvement
    W->>S: Save scores and the report
    W-->>B: Report
```

- **Video never leaves the browser.** Only the answer audio and the numeric visual metrics are sent. A copy of each answer's video is recorded next to the audio and kept in the browser's IndexedDB, so the report can play the parts that were too fast with picture. The bitrate and the number of days are in the `liveVideo` block of `shared/session.json`.
- The 5-second calibration records where the user's eyes and face are when they look at the lens. Eye contact and smile are then measured against that baseline.
- Answers are sent and analysed in the background, so the user moves straight to the next question. An answer that fails to send can be resent or re-recorded before the session ends.
- Live hints (face out of frame, gaze away, posture) are shown calmly during the answer and are computed from a short rolling window.

### 2.2 Upload mode

```mermaid
sequenceDiagram
    participant U as User
    participant B as Browser
    participant W as Web app API
    participant S as Supabase
    participant P as Speech service

    U->>B: Pick a video for a question (MP4, MOV or WebM, up to 50 MB and 3 minutes)
    B->>S: Upload the video with a signed link
    B->>W: Complete the upload
    W->>P: POST /analyze-video with a signed link (runs in the background)
    P->>P: ffmpeg splits audio and frames (5 frames a second)
    P->>P: Same speech analysis as Live mode
    P->>P: Same face, pose, object and behaviour models as the browser
    P-->>W: Speech and visual metrics
    W->>S: Save metrics, or a failure reason the page can show
    B->>W: Poll the status, then build the report as in Live mode
```

- There is no calibration step, so eye contact, smile and posture are measured against the first seconds of the answer. The report marks these scores as less precise than Live mode.
- The analysis keeps running after the user closes the page, and the page picks its status up again later.

## 3. Web app

Next.js 16 App Router with React 19, TypeScript in strict mode, Tailwind CSS 4 and shadcn/ui components. Every UI string exists in Indonesian and English, and a light and a dark theme come from the same design tokens.

### 3.1 Pages

| Route group | Pages |
|---|---|
| `(marketing)` | Landing page with an interactive sample report and the plans |
| `(auth)` | Sign in, sign up (profile, age check, consents) |
| `(app)` | Dashboard, practice setup, upload, report, history, progress, plans and plan status, settings and privacy |
| `(focus)` | Device check and calibration, interview room, checkout |

`proxy.ts` refreshes the Supabase session on every request and sends signed-out visitors to the sign-in page.

### 3.2 API routes

| Route | Purpose |
|---|---|
| `/api/auth/*` | Sign in with Google, or with a password followed by a one-time code sent by email; sign out |
| `/api/profile`, `/api/consents` | First-time profile and consent choices; changing consents later |
| `/api/sessions` | Start a session with three matching questions (one for a quick start), finish or cancel it |
| `/api/uploads` | Signed upload links for answer audio and videos, completing an upload, upload status |
| `/api/reports`, `/api/reports/media` | Build and read a session report; a short-lived link to play an answer back |
| `/api/history` | Past sessions, score trends and the weakest aspect for the dashboard |
| `/api/plans`, `/api/plan`, `/api/checkout`, `/api/payments/midtrans` | Plan list, the user's plan and usage, starting a payment, the signed payment notification |
| `/api/account`, `/api/account/export` | Delete the account; download the user's data as JSON or PDF |
| `/api/retention` | Scheduled clean-up of expired recordings |

### 3.3 In-browser vision

| Model | Used for | Runtime |
|---|---|---|
| MediaPipe Face Landmarker | Eye contact, smile and looking down | MediaPipe Tasks (GPU, then CPU) |
| YOLO26n-pose | Body keypoints for arms crossed, slouching and reading notes | ONNX Runtime Web |
| YOLO26n objects | Phone, book or laptop in view | ONNX Runtime Web |
| Behaviour detector v1 | Touching the face and the other trained behaviours | ONNX Runtime Web |
| Clothing model | A formal or casual tip, never scored | ONNX Runtime Web |

ONNX Runtime Web uses WebGPU when the browser has it and falls back to WebAssembly on the CPU. On the CPU the body models look at a smaller picture and run in the background, so the page stays responsive. When nothing can load, the page recommends Chrome, Edge or Upload mode. Frames are letterboxed and decoded exactly as during calibration, and unit tests compare the browser's numbers with the Python models.

### 3.4 Scoring

```mermaid
flowchart LR
    V[Visual metrics] --> D[Delivery scores<br/>scoring_bands table]
    S[Speech metrics] --> D
    S --> T[Transcript]
    T --> G[Gemini: STAR, relevance, clarity]
    S --> C[Clarity caps:<br/>unclear words, regional words,<br/>mixing in English sessions, swear words]
    T --> R[Relevance changes:<br/>role keywords, words to avoid]
    G --> CS[Content score]
    C --> CS
    R --> CS
    D --> O[Overall score<br/>shared/rubric.json weights]
    CS --> O
```

- Each delivery aspect is scored from 0 to 100 against a band stored in the `scoring_bands` table, calibrated on the team's own recorded answers. Pace has its own band per language.
- The content score is the mean of STAR, relevance and clarity.
- The overall score weights eye contact, posture, fillers, pace, pauses and voice at 12.5% each and content at 25%. Smile has weight 0: it is feedback only.
- An answer that does not address the question cannot score higher overall than its content score.
- Mixing Indonesian and English never lowers delivery, STAR or relevance; in an English session it lowers only clarity. Regional-language words and many unclear words lower only clarity. Missing the role's keywords or using a word from the words-to-avoid list lowers only relevance.
- Clothing and appearance are never scored.

Tunable numbers live in `shared/` JSON files or database tables, never in components.

## 4. Speech service

Python 3.12 and FastAPI, managed with uv.

| Step | Tool |
|---|---|
| Speech and pauses | Silero VAD |
| Transcript with filler tokens and word timings | faster-whisper with the team's fine-tuned model (CTranslate2, int8) |
| Indonesian or English tag per word | wordfreq |
| Pitch and volume | librosa |
| Upload-mode frames | ffmpeg, MediaPipe and the same ONNX models as the browser |

- `POST /analyze` takes an answer recording, or a signed storage link that the service downloads itself, and returns `SpeechMetrics`.
- `POST /analyze-video` takes an answer video and returns speech and visual metrics. The video is written to a temporary folder and deleted when the request ends.
- Only requests with the backend's service key are accepted, links are downloaded only from the project's storage host, and transcripts are never logged.
- `app/schemas.py` mirrors `shared/schemas/speech-metrics.schema.json`; a test fails when they drift.

## 5. Data

### 5.1 Tables

Every table has row-level security, and a user can read only their own rows. The service role key is used only on the server.

| Area | Tables |
|---|---|
| People | `profiles`, `consents` |
| Practice | `practice_sessions`, `session_questions`, `answers`, `uploads`, `reports` |
| Scoring | `scoring_bands` |
| Plans and payments | `plans`, `subscriptions`, `subscription_periods`, `payment_orders`, `session_usage` |
| Sign-in | `password_credentials`, `sign_in_challenges`, `auth_attempts` |
| Retention | `retention_settings` |

Schema changes are SQL migrations in `supabase/migrations/`.

### 5.2 Storage and retention

- Two private buckets: `answer-audio` and `answer-videos`. Files are uploaded and read only through short-lived signed links.
- Answer audio and uploaded videos are kept for 7 days after analysis so the user can play back parts of the report, then deleted automatically by a scheduled job. The user can delete them sooner. Audio is kept longer only when the user opted in to model training or HR rater sharing.
- Live answer video is not on the server. It is in the IndexedDB of the browser used for the practice, and is deleted on sign-out, on account deletion, or when a signed-in page opens after 7 days. The report looks for this video first and falls back to the answer audio from the server.
- Users can download all their data, delete their account with every session and recording, and change the optional consents at any time.

### 5.3 Privacy rules built into the design

- Analysis consent is required; training and sharing consents are optional and off by default.
- Self-registration needs age 18 or older.
- In Live mode raw video never leaves the browser. The copy for playback is stored only there.
- The language model receives only the transcript and the question, never names, emails or student numbers, and only through a paid tier that does not train on prompts.
- Recordings are analysed in Indonesia.
- No recordings, transcripts, emails or student numbers are kept in logs, test fixtures, screenshots or the repository.

## 6. Plans and payments

- Plans, prices and session limits live in the `plans` table: Free, a 24-hour Flash Pass, Live Monthly, Pro Monthly and Pro Yearly.
- Every started session counts against the plan, Live and Upload separately, and the database refuses a session once the limit is reached.
- Checkout uses Midtrans Snap in the sandbox. A plan is activated only by a correctly signed payment notification for the right amount; a repeated notification never activates a plan twice.

## 7. Deployment and CI

| Part | Host | How it gets there |
|---|---|---|
| Web app | Vercel (`echocv-beta.vercel.app`) | Built on every merge to `main` |
| Web app | The team's own server (`echocv.ked.my.id`) | A GitHub Actions workflow builds each green commit on `main`, copies it to the server and restarts it |
| Speech service | Google Cloud Run in Jakarta | CI publishes the image; `deploy/cloud-run.sh` deploys it. It scales to zero when idle and keeps its models in a private bucket |
| Database, auth, storage | Supabase | Migrations applied with the Supabase CLI |

CI runs on every pull request: lint, unit tests and build for the web app; lint, format check, tests and an image build for the speech service. Work reaches `main` only through reviewed pull requests with passing checks. Secrets live in each host's settings, never in the repository.

## 8. Model training and calibration

```mermaid
flowchart LR
    R[Consented team recordings<br/>Indonesian and English] --> CAL[Calibration<br/>eye contact, smile, posture, pace]
    R --> BD[Behaviour detector v1<br/>fine-tuned YOLO26n]
    R --> EV[Evaluation on people<br/>the models never saw]
    PUB[Public datasets] --> BD
    PUB --> WH[Whisper filler fine-tune]
    PUB --> CL[Clothing and clarity models]
    CAL --> TH[shared/thresholds.json]
    BD --> HUB[(Hugging Face Hub)]
    WH --> HUB
    CL --> HUB
    EV --> REP[docs/model-report-v1.md]
```

`shared/thresholds.json` is generated by the calibration code and never edited by hand. Results, including known gaps of each model, are in [model-report-v1.md](model-report-v1.md). Datasets and weights are never committed.

## 9. What changed from the first design

| Topic | First design (October) | As built |
|---|---|---|
| Database access | Postgres with Prisma | Supabase Postgres with SQL migrations and row-level security |
| Sign-in | Auth.js or Supabase Auth | Supabase Auth: Google, or a password with a one-time email code |
| Browser model runtime | LiteRT.js on WebGPU, ONNX as fallback | ONNX Runtime Web on WebGPU, WebAssembly on the CPU |
| Content scoring | A hosted model to be chosen | Gemini 3.5 Flash on the paid tier |
| Speech service host | A GPU machine or a laptop tunnel | Google Cloud Run in Jakarta, CPU only |
| Recordings | Deleted right after processing | Kept 7 days for playback, then deleted. Live video is kept only in the user's browser |
| Target users | IT students and fresh graduates | Any field or industry, with questions written for roles outside the built-in list |
| Added during development | | Plans and payments, clothing tip, clarity checks, role keywords and words to avoid, bilingual interface, dark theme, a second self-hosted deployment |

## 10. Licences

Ultralytics YOLO, including weights trained with it, is AGPL-3.0, so the repository is public. A closed commercial version would need an Ultralytics licence or a different pose and detection model. Some training datasets are for research use only; every checkpoint lists the datasets it used so a commercial version can be retrained.
