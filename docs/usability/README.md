# User Testing Round 1 Plan (KAN-56)

Preparation for **User Testing Round 1** of the EchoCV MVP web application (`https://echocv-beta.vercel.app`), scheduled for **Thu 3 Dec – Fri 4 Dec** (KAN-57) ahead of the **Sat 5 Dec** code freeze.

- **Owners:** Jae (lead), Ivan, Kenjo
- **Linked issues:** KAN-56 (preparation), KAN-57 (execution & results), KAN-87 (training data opt-in recordings with Ivan and Rei)
- **Baseline to compare against:** Prototype usability test (11 users, **SUS 67.3**; see [docs/design/final-qa.md](../design/final-qa.md) and [docs/pm/mvp-acceptance-criteria.md](../pm/mvp-acceptance-criteria.md))

---

## Documents in `docs/usability/`

| File | Purpose |
|---|---|
| [test-script.md](test-script.md) | Moderator script: pre-session checklist, consent & KAN-87 check, think-aloud briefing, and debrief. |
| [tasks.md](tasks.md) | Scenario-based tasks covering landing, onboarding, setup, calibration, Live room, Upload mode, and report. |
| [feedback-form.md](feedback-form.md) | 10-item System Usability Scale (SUS) questionnaire + scoring guide + open-ended questions. |

---

## Session Logistics

- **Target participants:** 5–8 participants (final-year IT students, fresh graduates, or early-career IT candidates in Indonesia), including **earlier prototype testers who struggled** (especially with the Interview Room or Privacy visibility) so we can verify whether the MVP fixes unblocked them.
- **Session length:** 30–40 minutes per participant (live in person or via video call with screen sharing).
- **Environment:** Latest **Google Chrome** or **Microsoft Edge** on a laptop with a working webcam and microphone, OS camera effects turned off, at `https://echocv-beta.vercel.app`.
- **Consent & KAN-87:** Before starting, participants review and sign [docs/consent-form.md](../consent-form.md) (with team placeholders filled in). Participants who opt into **model training** are also logged for **KAN-87** (Ivan and Rei).

---

## Roles During Each Session

| Role | Responsibility |
|---|---|
| **Moderator (Jae / Ivan)** | Guides the participant through [test-script.md](test-script.md), reads tasks neutrally, prompts think-aloud, avoids leading or rescuing too early. |
| **Observer / Note-taker (Ivan / Kenjo)** | Records task completion (`Pass`, `Pass with friction`, `Fail`), time on task, exact quotes, UI blockers, and browser/hardware issues. |
