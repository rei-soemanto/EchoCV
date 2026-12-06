# EchoCV

AI interview coach for Indonesian IT students and fresh graduates. It gives feedback on how an
answer is delivered in Indonesian or English (eye contact, posture, smile, filler words, pace,
pauses, voice) and on the answer's content.

- Architecture: [docs/superpowers/specs/2026-10-06-echocv-architecture-design.md](docs/superpowers/specs/2026-10-06-echocv-architecture-design.md)
- Tech stack and datasets research: [docs/tech-stack-and-datasets.md](docs/tech-stack-and-datasets.md)

## Repository layout

| Path | What | Tooling |
|---|---|---|
| `apps/web` | Next.js app: UI, API routes, in-browser vision | pnpm, Vitest, Playwright |
| `services/speech` | FastAPI speech service (VAD, ASR, prosody, upload-mode vision) | uv, Python 3.12, pytest |
| `ml` | YOLO training, Whisper fine-tune notebooks, score calibration | uv, Python 3.12, CUDA torch |
| `supabase` | Supabase config and SQL migrations (database, row-level security, storage buckets) | Supabase CLI |
| `shared` | Rubric, labels and JSON Schemas used by web and speech | pnpm package `@echocv/shared` |
| `docs` | Design docs, data-collection protocol, consent form | — |

## Prerequisites

- Node 22+ and pnpm 11 (`corepack enable` or `npm i -g pnpm`)
- [uv](https://docs.astral.sh/uv/) (it installs Python 3.12 itself; the system Python version doesn't matter)
- For upload-mode work: ffmpeg (`winget install Gyan.FFmpeg`)
- Docker is **not** needed locally. Everything runs natively; the speech service's Dockerfile is
  only for deployment and is built in CI.

## Setup and run

```bash
pnpm install
cp .env.example apps/web/.env.local       # fill in keys as they become available
pnpm models:pull                          # face, pose, object and behaviour models (HF_TOKEN in .env.local)

pnpm dev:web                              # http://localhost:3000
pnpm test                                 # Vitest
pnpm --filter web exec playwright install chromium   # once
pnpm --filter web test:e2e                # Playwright

npx supabase link --project-ref <your-project-ref>   # once, against the team Supabase project
npx supabase db push                      # apply supabase/migrations

cd services/speech
uv sync --group ml
HF_TOKEN=<read token> uv run python -m app.pull_model   # Whisper model into ml/artifacts/whisper/v0/ct2
uv run uvicorn app.main:app --reload      # http://localhost:8000/health
uv run pytest
```

## Never commit

Model weights (use the Hugging Face Hub), datasets, interview recordings and `.env` files. The
`.gitignore` covers these; check `git status` before committing.

## Week-1 checklist

Build checks:
- [ ] `cd services/speech && uv sync --group ml`, then confirm
      `uv run python -c "import mediapipe, faster_whisper, silero_vad, librosa"` works on 3.12.
- [ ] `cd ml && uv sync`, then confirm `torch.cuda.is_available()` is `True` on the RTX 3050 Ti.
- [ ] faster-whisper large-v3-turbo int8 runs on CUDA (needs the CUDA 12 cuBLAS + cuDNN 9 DLLs on
      Windows) and on CPU as a fallback.
- [ ] Benchmark MediaPipe Face Landmarker + yolo26n-pose together in the browser on the slowest
      team laptop.
- [ ] In Colab: LiteRT `w8a32` export of yolo26n-pose; check the `nms` / end-to-end output.

Data and admin:
- [ ] Send gated dataset requests through the supervising lecturer (MIT Interview, MA-52, IMED,
      DIKE-Face).
- [ ] Draft the consent form and data-collection protocol (`docs/`), and the bilingual question bank.
- [ ] Start recording mock interviews.

Team decisions (architecture doc §5):
- [ ] Database / auth / storage provider.
- [ ] Licence and repo visibility (Ultralytics YOLO is AGPL-3.0).

## Features

| Feature | Status |
|---|---|
| Database, row-level security and private storage for answer audio and videos | Done |
| Behaviour detector v1 and posture calibration on laptop-webcam recordings | Done |
| Speech analysis of an answer: fillers, pauses, pace, pitch, volume and language mixing | Done |
| In-browser vision models with a WebGPU path and a CPU fallback | Done |
| End to end test skeleton | Done |
| Browser and webcam test matrix | Done |
| MVP test plan and acceptance tests | Done |
| End to end tests for the live practice flow | Done |
| MVP acceptance criteria and sprint scope | Done |
| MVP demo script | Done |
| Bilingual interview question bank starter dataset | Done |
| Bilingual role and question set explanations for session setup | Done |
| Bilingual interview question bank for the MVP (81 questions across all roles and levels) | Done |
| Starting, finishing and cancelling a practice session with its questions | Done |
| Sign in with Google or an email link, with first-time profile and consent | Done |
| Sign-in and sign-up pages with profile, age check and consents | In progress |
| Password sign-in with an emailed code and remember me | In progress |
| Changing the password from Settings and privacy, confirmed with an emailed code | Done |
| Backend connection to the speech service | Done |
| Polish and bilingual UI with a bolder look, animated landing page and stickers | Done |
| Type any role in practice setup, with questions written for it from real job postings | Done |
| Sign up and sign in that check whether an email is registered, with a password strength bar and crack time estimate | Done |
| Uploading an answer's audio and analysing its speech | Done |
| Session report with delivery and content scores | Done |
| Uploading an answer video with a processing status | Done |
| Upload page with upload progress and analysis status per question | In progress |
| Upload analysis that keeps running after the user leaves, with a reason for each failure | Done |
| Practice history with score trends and the weakest aspect | Done |
| Download my data, delete my account and change consent | Done |
| Score bands calibrated on the team's recorded answers, fair to higher and lower voices | Done |
| Smile shown as feedback only, outside the overall score, and one shared setting for session length and timers | Done |
| Speaking pace target ranges for Indonesian and English answers | Done |
| Speech service ready for the backend: audio by signed link and a service key | Done |
| Eye contact and smile in the browser with a 5-second calibration | Done |
| Posture and behaviour events in the browser: touching the face, arms crossed, slouching, reading notes | Done |
| One command to download the models from a private Hugging Face repo | Done |
| Upload mode vision on the server: eye contact, smile and posture events from an uploaded answer video | Done |
| Speech service deployment image, checked and published by CI | Done |
| Speech service hosted on Google Cloud Run in Jakarta | Done |
| More accurate transcripts and a faster start of a practice session | Done |
| Web app hosted on Vercel at echocv-beta.vercel.app | Done |
| Web app self-hosted at echocv.ked.my.id, with automatic deployment from GitHub Actions | In progress |
| Live practice from session setup through calibration and the interview room to analysed answers | In progress |
| Quick start: a one-question "introduce yourself" session | In progress |
| Real practice history on the dashboard, history and progress pages, and the privacy page | Done |
| Landing page with the plans | Done |
| Plans page and Midtrans sandbox checkout with activation status | In progress |
| Midtrans sandbox checkout, payment webhook and current-plan API | Done |
| Report page with scores, time-stamped tips, transcripts and answer content feedback | In progress |
| Final design QA of both practice flows and the design walkthrough for the MVP demo | Done |
| Design QA of the implemented pages against the Figma design | Done |
| Fixes from the MVP regression test: fair scores for off-topic answers, word choice, fastest stretch, skipped questions, PDF data copy and faster analysis | Done |
| The whole app in Indonesian or English, following the user's language choice | Done |
| Live answers analysed in the background, plan status and payment history | Done |
| Plan changes: queued purchases and one order per purchase | Done |
| New prices with Live and Upload session limits: Free, Flash Pass, Live Monthly, Pro Monthly and Pro Yearly | Done |
| Clothing feedback: a formal or casual tip at calibration and in the report, never scored | Done |
| Clarity checks: unclear words, regional language words and a published speaking pace standard in the report | Done |
| Calibration environment checks: a sound check that must pass, a noisy room warning, and busy background and glasses glare tips | Done |
| Keeping answer audio and videos for 7 days so parts can be played back (backend) | Done |
| Cost price per practice session and per plan, plan prices and break-even point | Done |
| Final model report: vision models on seven people and filler detection on real speech | Done |
| Dark theme from the design system's night colours, following the device or the user's choice | Done |

## Progress so far

- The whole app has a bolder look in the same green theme. The landing page opens with a big "Answer. Review. Answer better." headline, a moving timecode tape, a sample answer marked second by second, colour bands and stickers, and the signed-in pages, sidebar, sign-in page and practice room share the same outlined cards, bright badges and clearer button hierarchy. Animations respect reduced motion.
- Practice setup now lets users type any role they apply for, with the built-in roles as suggestions. A role close to a built-in one uses that role's questions. Any other role gets technical and situational questions written for it by the language model, guided by the skills real job postings ask for, collected with a polite scraper of public postings (`tools/job-scraper`) that stores only skill names. If the language model is unreachable, questions that fit many IT roles are used instead. The speech, vision and scoring models never use the role, so they are unaffected.
- Sign in and sign up are now separate tabs. Signing in with an email that is not registered, or signing up with one that already is, says so and offers the right next step. A new password needs 10 or more characters with a lowercase letter, an uppercase letter, a number and a symbol, must not be a common word, a sequence or part of the email, and must reach the Hard to guess level. A strength bar shows an estimated time to crack it. The same rules apply when changing the password in settings. The role field in practice setup now shows tappable suggestions instead of a dropdown arrow.
- The database stores profiles, consents, practice sessions, questions, answers, uploads and reports. Every table has row-level security so a user only ever sees their own data, and answer audio and videos go to private storage buckets.
- Eye contact, smile, looking down at notes and the four behaviours (touching the face, arms crossed, slouching, reading notes) are now tuned on the team's own laptop-webcam recordings and measured on people the models never saw. With seven people, eye-contact accuracy rose from F1 0.70 to 0.89 and reading notes is detected at F1 0.77; a test on three people the first models never saw is included. The results are in `docs/model-report-v1.md`.
- The speech service analyses a recorded answer in Indonesian or English: it finds vocal fillers such as "eee" and "hmm", filler words like "jadi" or "kayak" when they come with a hesitation, pauses and long pauses, words and syllables per second, pitch, pitch variation and volume, and marks each word as Indonesian or English so language mixing can be shown. A one-minute answer takes about half a minute on a laptop CPU.
- The face, pose, object and behaviour models now load in the browser: on WebGPU where the browser has it, and on the CPU otherwise, with a clear message when neither works. The browser letterboxes and decodes frames exactly as during calibration, checked against the Python models on the team's recordings.
- Built the Playwright end-to-end test skeleton with page objects for setup, calibration, interview room, upload and reports, verified with fake media streams.
- Added end-to-end tests for the live practice flow with a signed-in test user: creating a session, the calibration lock, resuming after a reload, skipping every question, finishing and opening the report, and the sign-in redirect for signed-out visitors.
- Defined the browser and webcam test matrix covering Chrome, Edge, Safari and Firefox across team laptop profiles and mobile viewports for landing and report pages.
- Added the MVP test plan and acceptance tests covering authentication, calibration, live practice, upload mode, and feedback reports.
- Defined testable MVP acceptance criteria, business-rule checks, and sprint scope boundaries across live practice and upload modes.
- Started the bilingual Indonesian and English interview question bank in `shared/questions/` covering general, behavioural, and IT role-specific sets.
- A signed-in user can start a practice session for their role, level, language, question set and mode, and gets three matching questions in the session language (or one "tell me about yourself" question for a quick start). The mode and language stay fixed, and the session can be finished or cancelled.
- Users can sign in with Google or a sign-in link sent by email. On first sign-in the app saves their profile and consent choices: analysis consent is required, training and sharing stay off unless they turn them on, and users under 18 cannot register on their own. Practice, report and dashboard pages now need a signed-in user.
- The app now has its sign-in and sign-up pages: sign in with an email link or Google, then, the first time, give a name, date of birth (18 or older), status, language and consents, with the analysis consent required and the optional ones off. Nobody reaches practice, reports or the dashboard before that is saved, and the sidebar shows who is signed in and lets them sign out. Email sign-in and sign-up work with a real account; Google sign-in has not been tried yet.
- The backend can send a recorded answer to the speech service and get its speech metrics back, waiting a limited time and trying again when the service is busy or unreachable.
- In a live session, the browser can upload each answer's audio straight to private storage with a short-lived signed link, then ask the backend to analyse it: the speech service fetches the recording by its own signed link and the speech metrics, transcript and the browser's eye-contact numbers are saved with the answer. Re-recording a question is allowed until it is analysed, and a busy speech service can be retried.
- A finished session now gets a report: each delivery aspect is scored from editable scoring bands, the answer content (STAR, relevance, clarity) is scored by the AI in the session language, and the overall score follows the shared rubric with smile left out. Time-stamped tips point to long pauses, fillers and body language. If the AI is unavailable the delivery scores are still saved and the content score can be retried, and the answer audio is deleted afterwards unless the user agreed to keep it. The scoring bands are a first estimate until they are checked against HR ratings.
- In upload mode, the browser can upload an answer video of up to 10 minutes and 500 MB (MP4, MOV or WebM) straight to private storage. The backend sends it to the speech service in the background and the upload page can check its progress; the video is always deleted afterwards, and an analysis that fails is marked as not counted.
- Upload mode now has its page: for each question, pick or drop one video (checked for type, 500 MB and 10 minutes before it is sent), see the upload progress, cancel it, or skip the question, and upload the next video while earlier ones are analysed. Closing and reopening the page picks up where it was, a failed analysis can be uploaded again, and the session goes to its report when every question is done. Not yet tried with real Supabase and the speech service.
- A sent video now keeps being analysed after the user closes the page. The app can list the user's recent videos with their session and pick up each one's status again later, an analysis that runs too long is stopped and marked not counted instead of hanging, and every failure comes with a reason the page can show: too long to analyse, the analysis service is busy, the video could not be read, the file is too large, or a server problem.
- The dashboard can now load a user's practice history in one request: past sessions with their overall score, score trends over time for the overall score and every aspect, each aspect's average, the weakest aspect to work on (smile is never picked) and how much the score has changed since the first session.
- Users can now download all their data as a file, delete their account together with every session, score and stored recording, and turn the training and HR rater consents on or off at any time. Turning off the last of those two consents deletes the audio kept so far. Recordings left in storage after their limit (24 hours to start with) are deleted automatically by a scheduled job, except analysed audio the user agreed to keep.
- Smile is now shown as feedback only and no longer counts in the overall score, and the number of questions, the 15-second preparation time and the 3-minute answer limit come from one shared setting in `shared/session.json`.
- Speaking pace now has its own target range for Indonesian and English, measured on the team's recorded answers: pace is judged in syllables per second so Indonesian answers are not rated slower, and shown in words per minute (about 120 to 145 in Indonesian and 140 to 175 in English for the team). These ranges are a first estimate until they are checked against HR ratings.
- The speech service can now take an answer either as an uploaded file or as a signed storage link that it downloads itself, only from the project's storage host, and it accepts requests only from the backend once a service key is set.
- The browser can now take a 5-second look-at-the-camera calibration and then measure eye contact and smile against it for every answer, using the constants tuned on the team's recordings and checked against the Python calibration code. It gives a live hint when the face leaves the frame or the gaze stays away, and counts time out of frame as no eye contact.
- The device check page now has the 5-second calibration: the user looks at the lens while a countdown runs over the camera preview, the baseline is kept in the browser tab for the interview room, and the interview can only start once it succeeds. When no face is seen it says so and offers a retry, it notes when the face model runs on the CPU, and it points to Chrome, Edge or Upload mode when the browser cannot run it. Not yet tried on a real webcam.
- During a live answer the browser now notices touching the face, crossed arms and slouching from body keypoints, and reading notes held up or on the desk, using the rules and detector tuned on the team's recordings and checked number for number against the Python calibration code. Each behaviour becomes a time-stamped event for the report, and the current ones are available for live hints.
- The sessions API, the QA test plan and the MVP acceptance criteria now all use the same session settings (3 questions, 15-second preparation, 3-minute answers), the smile rule and the pace ranges from `shared/`.
- A signed-in user can now set up a live session (role, level, question set, language, mode), calibrate, and answer the questions in the interview room: 15 seconds to prepare, up to 3 minutes per answer, calm live hints for eye contact and posture, one restart per question, and skip. Each answer's audio and its eye-contact, smile and behaviour numbers are sent for analysis, a busy speech service can be retried, and the session finishes when the last question is done. Not yet tried end to end with real Supabase and a real webcam.
- The report's score bands are now measured on the team's recorded answers instead of starting guesses: full marks start at the team's typical answer, and zero sits at the staged clips (looking away, slouching and the other behaviours) for eye contact and posture, or at twice the team's worst answer for fillers, long pauses and language mixing. Pace has its own band per language, and voice is judged on pitch variation relative to the speaker's own pitch, so higher and lower voices are scored alike. The bands are a first estimate until they are checked against HR ratings.
- Every teammate can now download the face, pose, object and behaviour models with `pnpm models:pull`, and the speech service's Whisper model with one command in `services/speech`, from a private Hugging Face repo using a shared read-only token. Each file is pinned to one upload and checked before use, so everyone runs exactly the same models.
- A finished session now opens its report page: the overall score, fillers per minute, long pauses and the content score, a pace meter against the session language's target range, and for each question a timeline of issues, time-stamped tips, the transcript with fillers marked and what went well or could improve in the answer. The report is built the first time it is opened, and answer content the AI could not score yet can be scored again from the page. Not yet tried end to end with real Supabase.
- The report's filler target now comes from the scoring bands, so it always matches how fillers are scored, and reports from Upload mode say that eye contact, smile and posture are less precise than in Live mode.
- The flow is smoother before the MVP demo: the interview room now finishes the session after the last question (it used to start over), a double click no longer skips two questions, and failed skips or recordings can be retried. First-time users get a short guide before the first question, "Latihan cepat" starts a one-question session, the report leads with the three aspects that cost the most points and one next step for each, and broken or missing pages explain themselves in Indonesian. Not yet tried with a real recording.
- After the mid-MVP check, the app pages show the user's own data: the dashboard, session history and progress pages read the real practice history, and the privacy page changes consents, downloads the user's data and deletes the account. The date of birth fills in three boxes that move on by themselves, new sessions start in the language chosen at sign-up, waiting for an upload or a report shows a moving progress bar, upload failures say exactly what went wrong, the calibration face guide is centred with the countdown above the preview, and small notes are larger and darker. Not yet tried with a signed-in account.
- Session setup now displays bilingual-bank explanations for every role, experience level, question set, quick-start session, and per-role technical track, while Upload mode and the dashboard show specific upload failure reasons and let users resume background video analyses after leaving the page.
- The landing page now lists all four plans, including Tahunan at Rp 299.000 a year, each leading to the plans page, and a visitor who is already signed in sees "Ke beranda" instead of "Masuk".
- Signed-in users now have a plans page with the four plans and their current one (Gratis for everyone for now). The buy buttons stay off until the Midtrans sandbox checkout is ready.
- The plans page now loads live pricing and active subscription status from the server, and each paid plan opens a Midtrans sandbox checkout flow with three-step progress labels, Snap popup with a verified hosted redirect fallback, pending, success and failed states, and automatic webhook activation polling. Not yet tried with live Midtrans sandbox keys.
- Plans can now be bought through the Midtrans sandbox: the server sets the price from the plans table, creates the Snap payment, and activates Sprint Pass (7 days), Premium (30 days) or Tahunan (365 days) only when Midtrans sends a correctly signed payment notification for the right amount. A repeated notification never activates a plan twice, and buying again adds to the time still left. The plans page can read the plans and prices from the server, so prices are set in one place.
- Paid plans now activate for Midtrans merchants that sign payment notifications with a separate signature key.
- The speech service can now analyse an uploaded answer video in one request: the video's audio gets the usual speech analysis, and sampled frames go through the same face, pose, object and behaviour models as the browser to give eye contact, smile and posture events. With no calibration step, upload mode measures against the first seconds of the answer and says so, so the report can mark it as less precise than Live mode. The video is deleted as soon as the request ends. On a laptop CPU a video takes about as long as it plays, and on two of the team's answers eye contact came within a percentage point of the calibration measurements.
- The speech service now has a deployment image that CI builds, starts and checks on every pull request, then publishes on every merge. A host only needs Docker and three settings: on first start the container downloads its models itself, and the service is then reached over https by the web app.
- The speech service now runs on Google Cloud Run in Jakarta, so answers are analysed in Indonesia: audio and video analysis both work on the hosted service. It scales to zero when nobody practises, keeps its models in a private bucket so a cold start downloads nothing, and accepts only requests with the backend's service key.
- The web app is live at https://echocv-beta.vercel.app, hosted on Vercel in Singapore next to the database. It talks to the hosted speech service, downloads the browser models while it builds, and keeps its keys in Vercel's hidden settings instead of the repository.
- The web app now also runs on the team's own server at https://echocv.ked.my.id over HTTPS, and deletes expired recordings there every day. A GitHub Actions workflow builds each change to the main branch and copies it to the server once the checks pass; it starts working after the server's SSH secrets are added to the repository. Google sign-in returns to the right address on a self-hosted server.
- Leftover answer recordings are now cleaned up automatically every night at 02:00 WIB by a scheduled job on the host, and the build steps live in the repository instead of only in the host's settings.
- Transcripts are more accurate: measured against hand-corrected answers, the speech service now gets about 11 in 100 words wrong instead of 13, with half as many missing words in Indonesian, for about 5% more processing time. A practice session also opens faster: the face, pose and behaviour models start loading during the device check, load at the same time instead of one after another, and are reused from calibration instead of being loaded twice.
- Upload mode now accepts answer videos of up to 50 MB and 3 minutes, the same 3 minutes as a live answer. Every video it accepts can be stored and fully analysed, instead of being refused by storage or stopped halfway through a long analysis.
- Wrote the end-to-end MVP demo script in `docs/pm/mvp-demo.md` covering Live mode, Upload mode, feedback reports, plans, privacy controls, team presenter timings, and contingency checks.
- Confirmed the seven MVP IT roles and added bilingual Indonesian and English explanations for every role, experience level, question set, role-specific technical track, and quick-start flow in `shared/questions/explanations.json`.
- Expanded the bilingual interview question bank in `shared/questions/bank.json` to 81 Indonesian and English questions across general, behavioural, and all seven IT role-specific tracks, so every role and experience level (`internship`, `fresh_graduate`, `junior`, `mid_level`) has at least 10 matching prompts per question set.
- Both practice flows passed a final design check before the MVP demo, and the presenters have a design walkthrough of what to show on each screen, in `docs/design/final-qa.md`.
- Every implemented page was checked against the Figma design and the Paper and Ink rules. Nothing blocks the MVP demo; the differences, and whether the page or the design should change, are listed in `docs/design/qa.md`.
- After the MVP regression test, an answer that does not address the question can no longer get a high practice score from good delivery alone, swear words and crude slang are pointed out at their moment and lower clarity, and each answer shows its fastest 15-second stretch with its pace. Users can go back to skipped questions before the session ends, email a report summary from the report page, and download their data as a readable PDF besides the full JSON. Content rescoring is limited per answer, the report scores all answers at the same time, and the speech service uses every CPU it is given.
- The whole app now speaks Indonesian or English. Signed-in users see the language they chose when signing up, and picking a language in sign-up switches the page at once. Visitors start in their browser's language, and everyone can switch with the ID / EN control in the header or sidebar, or signed-in users with the language dropdown on the settings and privacy page. A practice session still keeps its own interview language.
- In Live mode an answer is now sent and analysed in the background, so the user goes straight to the next question; answers that fail to send wait in the end-of-session review with a resend or re-record option. A new plan status page shows how much of the plan is used with a progress bar, a 7-day grace period after the plan ends before it goes back to Free, and every payment marked approved, declined or pending, failed ones included.
- Buying a plan while another is still running now queues it after the current one, and Sprint Pass can only be bought once Premium or Yearly has reached its due date. Only Premium and Yearly get the 7-day grace period, shown only after the due date, and renewing during it counts from the day the plan ended. Premium and Yearly can be cancelled to end exactly on the due date with no grace period. Reopening an unfinished payment reuses the same order, so one purchase never shows up as two.
- A small clothing model now tells the user whether their outfit looks formal or casual, as a kind tip only that never counts in any score. It checks once after calibration, samples every 5 seconds during Live answers, and runs on uploaded videos too. Trained on public clothing photos cropped to the upper body like a webcam view, it is right about 94% of the time on photos it never saw, and it stays silent when it is not sure. Traditional and religious dress is left out of its training, so it is never judged.
- The report now looks at how clearly each answer was spoken. When an answer has more words that may have been hard to hear than the team's own recordings usually do, the report marks them and the clarity score goes down. Words from a regional language such as Javanese are marked in the transcript as not supported yet and also lower only clarity, in Indonesian and English sessions alike, while delivery, STAR and relevance stay the same. Both were calibrated on public speech data with expert ratings and on the team's answers, where no team answer was wrongly flagged as Javanese. The pace section now shows a published speaking pace standard for each language, with its source, next to the range measured from the team's recordings.
- The device check now makes sure the microphone hears the user before practice starts: the interview stays locked until they have spoken clearly above the room's background noise, and a noisy room gets a warning. Calibration also checks the camera image on the device: it suggests a plain background when the room behind the user looks busy, and asks users with glasses to change the light or angle when the lenses reflect it. Both camera checks were tuned on the team's recordings, where they never warned a plain room or someone without glasses. On those recordings eye contact was measured as accurately for people wearing glasses as for those without.
- Answer audio and uploaded videos are now kept for 7 days after analysis, then deleted automatically, and the backend can give a report a short-lived link to play an answer back to its owner only. Audio the user agreed to keep for training or HR raters stays longer.
- From the lecturer's feedback at the MVP review: the report now opens with a short summary, how the interview went and at most four plain points such as which aspect to improve, repeated words, too many fillers, long pauses or answers spoken too fast, and the strongest aspect, so the full breakdown below is optional reading.
- From the lecturer's feedback at the MVP review: the landing page now says what EchoCV gives (visual and voice feedback, answer content scoring, a summary and next steps), and the landing page, session setup and report say that EchoCV detects speaking style to build interview skills and scores answer content with the STAR method.
- Live mode was measured end to end with behaviour detector v1. With WebGPU it keeps up with its targets: the face about 10 times and the body models about 5 times a second, without freezing the page. On computers without WebGPU the body models used to freeze the page and slow eye contact down to under 2 checks a second; they now run in the background, so the page stays smooth and eye contact is checked about 10 times a second again. The speech service is now checked against the browser's detector results, so Live and Upload mode use the same detector version.
- Filler detection was measured on real Indonesian and English interview answers for the first time: on one team member's hand-corrected answers it finds about 9 in 10 fillers, and about 8 in 10 of the fillers it reports are real (better in English than in Indonesian). Drawn-out sounds like "aaa", "eeee" and "uuu" now count as fillers too, while short words like "UU" do not. More team members' corrected answers will make this measurement firmer.
- The progress page now shows how each aspect changed over time: a small line per aspect across every session, the first and latest score, and whether it went up or down, next to the overall score trend and the average per aspect.
- The report now marks every part of an answer that was spoken too fast, not only the fastest one, on the answer's timeline with its time, pace and words. Each part can be played back from the answer's recording while it is kept for 7 days, and after that the report says the recording was deleted.
- Live mode now runs better on laptops without WebGPU: the body models look at a smaller picture there, so posture and behaviour are checked almost 5 times a second instead of under 2, while the page stays responsive. On the team's recordings the smaller picture still found the person every time and moved the body points by less than 2% of the person's width. Laptops with WebGPU and Upload mode are unchanged.
- Email sign-in now asks for a password and then a one-time code sent by email, with a remember me choice, an animated two-step form, and a way to create or reset a password. Google sign-in is unchanged. Sending real codes still needs the mail account to be set up.
- The cost of running EchoCV is now worked out in `docs/pm/hpp-and-pricing.md`: the fixed monthly cost, the cost of one Live or Upload practice session, the payment fees, and the plans that follow from it (Free, a 24-hour Flash Pass, Live monthly, Pro monthly and Pro yearly) with session limits so every paid plan stays profitable, the number of paying users needed to break even, and a first-year projection.
- The plans now follow the new prices: Free (3 Live sessions a month), a 24-hour Flash Pass (5 Live and 1 Upload), Live Monthly (15 Live), Pro Monthly (20 Live and 5 Upload) and Pro Yearly (the Pro limits every 30 days for a year). Every session a user starts counts, Live and Upload separately, and the database refuses a session once the limit is reached, even if a session is deleted afterwards. The plans page, plan status page, practice setup and dashboard show how many sessions are left and until when; practice setup turns off a mode that is used up or not in the plan. A higher plan starts at once with a fresh quota, the same or a lower plan waits for the current one, the Flash Pass waits until a Live or Pro plan ends, there is no grace period or cancelling, and the Flash Pass hides virtual account payments. Older plans keep running with the limits of the nearest new plan.
- Users who sign in with a password can now change it on the Settings and privacy page: they type the new password twice, enter the 6-digit code sent to their account email, and their other devices are signed out. Accounts that only use Google do not see this section.
- The model report (`docs/model-report-v1.md`) is now final. It adds filler detection measured on real speech through the same settings the speech service uses: about 9 in 10 fillers are found (F1 0.84 overall, 0.97 in English, 0.78 in Indonesian) on one team member's hand-corrected answers. It also lists the known gaps of each model, and notes that the browser runs every vision model with ONNX Runtime Web.
- The whole app now has a dark theme built from the design system's night colours. It follows the device's light or dark setting by default; a sun and moon button in the sidebar, the top bar, the landing page and the sign-in page switches it in one click, and Settings and privacy has a Match my device, Light or Dark choice saved in the browser. The page opens in the right theme with no white flash, and the bright colour bands, stickers and badges keep their colours with dark text so they stay readable.

## Contributors

| Name | Work |
|---|---|
| Dave | Built the app shell and pages from the Paper and Ink design, with the landing page, dashboard and sidebar navigation. Added webcam and microphone capture with the device check page, which records only the audio so video stays on the device. Built the 5-second calibration screen that gates the interview room. Built the live practice flow: session setup, the interview room with timers, live hints, restart and skip, and sending each answer for analysis. Built the report page with scores, time-stamped tips, transcripts and content feedback. Built the sign-in and sign-up pages. Built the upload page with progress for Upload mode. Polished the practice flow with a first-time guide, quick start, next steps in the report and error pages. Connected the dashboard, history, progress and privacy pages to real data and made the mid-MVP check fixes. Added role, level, question-set and per-role technical explanations to session setup, plus specific upload failure reasons and background upload recovery on the upload page and dashboard. Finished the landing page with the plans. Built the plans page and Midtrans sandbox checkout flow with live plan prices, Snap payment and activation status views. Added the explanation copy and STAR disclaimer from the lecturer's feedback. Added the short summary at the top of the report. |
| Ivan | Defined the MVP acceptance criteria, business-rule verification checks, and scope boundaries across live practice and upload modes. Created and expanded the bilingual Indonesian and English interview question bank to 81 questions across general, behavioural, and all seven IT role-specific sets and four experience levels. Confirmed the seven MVP roles and added bilingual Indonesian and English explanations for roles, question sets, and quick start for session setup. Wrote the end-to-end MVP demo script covering Live mode, Upload mode, reports, plans, privacy controls, and presenter timings. Worked out the cost price of a practice session and of each plan, the plan prices with their session limits, and the break-even point. |
| Kenjo | Built the Playwright end-to-end test skeleton with page objects for setup, calibration, interview room, upload and reports. Added end-to-end tests that sign in a test user and walk the live practice flow from setup to the finished report. |
| Life | Set up the Supabase database, row-level security and private storage so each user's practice data stays their own. Built the sessions API that starts a practice session with matching questions from the question bank and finishes or cancels it. Added sign-in with Google or an email link, first-time profile and consent saving, and protected app pages. Connected the backend to the speech service so an answer's recording comes back as speech metrics. Built the uploads API that stores each answer's audio in private storage and saves its speech and eye-contact metrics. Built the reports API that scores delivery and answer content, saves the report and deletes the audio unless the user chose to keep it. Added video uploads for upload mode with a processing status the upload page can check. Built the practice history API behind the dashboard's score trends. Added data download, account deletion, consent changes and the automatic clean-up of leftover recordings. Put the web app online on Vercel, connected to the hosted speech service and the database, with a nightly clean-up of leftover recordings. Built the Midtrans sandbox checkout, the signed payment webhook that activates a plan, and the API that tells the app which plan a user is on. Fixed paid plans not activating when Midtrans signs payment notifications with a separate signature key. Made answer recordings and videos stay available for 7 days, with a short-lived private link to play each answer back. Moved the web app to a self-hosted server with HTTPS and a daily recording cleanup, and added automatic deployment from GitHub Actions. Replaced the emailed sign-in link with a password followed by a one-time email code, with a remember me choice and a two-step animated form. Stopped a used practice session from being given back to the plan quota. Gave the whole app a bolder look in the same green theme: an animated landing page with a marked sample answer, colour bands and stickers, plus outlined cards, a clearer sidebar and button hierarchy on every page. Let users type any role in practice setup and built a scraper of public job postings plus language model questions so roles outside the built-in list get fitting questions. Separated sign in from sign up, so unregistered and already registered emails are told apart, and added the password strength bar with crack time and minimum rules. |
| Rei | Tuned the eye-contact, smile, looking-down and posture rules and trained behaviour detector v1 on the team's own webcam recordings, so feedback holds up on ordinary laptop cameras. Built the speech analysis that turns a recorded answer into fillers, pauses, pace, pitch, volume and language mixing. Packaged the face, pose, object and behaviour models to run in the browser, with a CPU fallback when WebGPU is missing. Kept smile out of the overall score and put the session length and timers in one shared setting. Measured the team's speaking pace in both languages to set fair pace ranges for Indonesian and English. Brought the sessions API, test plan and acceptance criteria in line with these shared settings. Let the speech service fetch answers from a signed storage link and accept only the backend's requests. Built the in-browser eye-contact and smile measurement with its 5-second calibration and live hints. Made the browser spot touching the face, crossed arms, slouching and reading notes during an answer. Calibrated the report's score bands on the team's recorded answers and made the voice score fair to higher and lower voices. Put the models in a private Hugging Face repo that every teammate can download from with one command. Made the speech service measure eye contact, smile and posture from uploaded answer videos for Upload mode. Built the speech service deployment image that CI checks and publishes, and set up the speech service on Google Cloud Run in Jakarta. Made transcripts more accurate, measured on hand-corrected answers, and made practice sessions open faster. Checked every page of the app against the Figma design and listed what to change after the MVP demo. Did the final design check of both practice flows and wrote the design walkthrough for the MVP demo. Fixed the MVP regression findings: off-topic answers can no longer score high on delivery alone, swear words are flagged, each answer shows its fastest 15-second stretch, skipped questions can be answered before finishing, reports can be emailed, data downloads as a PDF, and analysis runs faster. Made the whole app available in Indonesian and English, following each user's language choice. Let Live answers be analysed in the background, and added the plan status page with payment history. Made plan changes queue after the running plan and stopped one purchase from creating two orders. Trained a clothing model that gives a kind formal-or-casual tip at calibration and in the report, in both Live and Upload mode, without ever affecting the score. Added the device check's sound check, noisy room warning, and busy background and glasses glare tips, tuned on the team's recordings. Made the report mark words that may have been hard to hear and words from a regional language, letting both lower only clarity, and added a published speaking pace standard for each language. Measured filler detection on the team's hand-corrected answers and made drawn-out sounds like "aaa" count as fillers. Kept live mode smooth on computers without WebGPU and checked that Live and Upload mode use the same behaviour detector. Added each aspect's trend over time to the progress page. Marked every part of an answer that was spoken too fast in the report, each playable from the kept recording. Made live mode check posture almost three times as often on laptops without WebGPU. Moved the plans to the new prices with Live and Upload session limits that the database enforces, shown on the plans, plan status, practice setup and dashboard pages, with higher plans starting at once and the Flash Pass paid without virtual accounts. Added the password change on the Settings and privacy page, confirmed with an emailed code. Wrote the final model report with the filler detection results on real speech and the known gaps of every model. Added the dark theme from the design system's night colours, with a quick toggle and a theme choice in Settings and privacy. |
