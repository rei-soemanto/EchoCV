# User Testing Round 1: Moderator Test Script

Use this script for every Round 1 session so all participants receive the same instructions and neutral prompts.

---

## 1. Pre-Session Checklist (10 Minutes Before)

- [ ] Open `https://echocv-beta.vercel.app` in an incognito/clean **Chrome** or **Edge** window (desktop width >= 1280 px).
- [ ] Confirm the Jakarta Cloud Run speech service is warm (or run a quick `/health` check) so analysis does not stall on cold start.
- [ ] Have a short sample `.mp4` interview clip (15–25 seconds, < 15 MB) ready on the desktop in case you test Upload mode (`/upload`).
- [ ] Prepare a fresh test account or let the participant use their own email/Google account for `/sign-up` (note: minimum age 18+ applies).
- [ ] Prepare [docs/consent-form.md](../consent-form.md) (physical or digital copy with team details filled in) and [feedback-form.md](feedback-form.md).

---

## 2. Welcome & Consent (3–5 Minutes)

> "Halo [Nama], terima kasih sudah meluangkan waktu untuk mencoba **EchoCV** hari ini. EchoCV adalah aplikasi latihan wawancara kerja berbasis AI untuk bidang IT.
>
> Hari ini kami **menguji aplikasinya, bukan menguji kamu**. Tidak ada jawaban benar atau salah. Kalau ada bagian yang membingungkan, lambat, atau terasa aneh, itu justru masukan yang paling membantu kami.
>
> Sesi ini berlangsung sekitar 30–40 menit. Selama mencoba, tolong **ucapkan apa yang sedang kamu pikirkan** (*think-aloud*) — misalnya apa yang kamu cari, apa yang kamu harapkan terjadi saat mengklik tombol, atau bagian mana yang bikin ragu."

### Consent & KAN-87 Check

> "Sebelum mulai, mohon baca dan isi formulir persetujuan ini. Bagian analisis jawaban wajib untuk menjalankan latihan, sedangkan bagian **pelatihan model** bersifat opsional. Kalau kamu memilih ikut pelatihan model, sesi rekamanmu juga akan dicatat untuk tim pelatihan model (KAN-87)."

- Confirm whether the participant signed the consent form.
- Record `participant_id` (e.g., `ut01`, `ut02`) and whether `model_training` opt-in is `Yes` / `No` (for KAN-87).
- Ask permission to record the screen/audio of the usability session for internal note-taking only.

---

## 3. Earlier Prototype Tester Check (If Applicable, 2 Minutes)

Ask only if the participant took part in the earlier prototype usability test and had trouble:

> "Di tes prototipe sebelumnya, ada beberapa bagian yang terasa membingungkan atau menghambat. Sebelum kita mulai versi terbaru ini, masih ingat bagian mana yang waktu itu paling bikin kamu tersendat?"

*(Note their answer before starting Task 1, then observe whether the same friction still happens in Tasks 1–6.)*

---

## 4. Running the Tasks (20–25 Minutes)

Deliver tasks one by one from [tasks.md](tasks.md).

### Facilitation Rules

- **Do not lead:** If the participant asks *"Harusnya klik yang mana?"*, respond neutrally: *"Menurut kamu, tombol atau menu mana yang paling masuk akal untuk diklik?"*
- **Wait before helping:** Give them at least 15–20 seconds to explore if they hesitate. Only step in if they are completely blocked so the rest of the session can continue, and mark that task as **Fail** or **Pass with friction**.
- **Prompt think-aloud gently:** *"Sekarang lagi lihat bagian mana?"* or *"Apa yang kamu kira akan terjadi setelah ini?"*
- **Check copy & bilingual clarity:** Notice if they pause on any Indonesian/English wording, explanation text, or badge.

---

## 5. Wrap-Up & Feedback Form (5–8 Minutes)

> "Terima kasih banyak, semua tugasnya sudah selesai! Sekarang tolong isi kuesioner singkat (SUS) dan beberapa pertanyaan terbuka tentang pengalamanmu tadi."

1. Share [feedback-form.md](feedback-form.md) (or the matching Google Form / sheet).
2. Ask the quick debrief questions while their memory is fresh:
   - *"Bagian mana yang paling membantu?"*
   - *"Bagian mana yang paling membingungkan atau bikin ragu?"*
   - *"Kalau ada satu hal yang harus kami perbaiki sebelum rilis, apa itu?"*
3. Thank the participant and remind them how their data/recordings are handled per the consent form.
