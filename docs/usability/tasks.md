# User Testing Round 1: Participant Tasks

Give each task to the participant one at a time. Do not explain the UI beforehand.

---

## Task 1 — Understand EchoCV & Sign Up (`/`, `/sign-in`, `/sign-up`)

**Prompt:**
> "Bayangkan kamu mahasiswa tingkat akhir / lulusan baru IT yang mau latihan wawancara. Buka halaman utama EchoCV, pelajari sebentar apa yang aplikasi ini tawarkan, lalu daftar atau masuk untuk mulai menggunakan aplikasi."

**What to observe:**
- Do they understand what EchoCV does, the **"Yang Anda dapatkan" / "What you get"** section, and the **STAR** explanation?
- Do they notice the Live privacy promise (*video dianalisis di perangkat*)?
- Can they complete the 4-step `/sign-up` (name, 18+ DOB, candidate status, preferred language & consents) without confusion?
- Do they notice that optional consents (`Pelatihan model`, `Penilaian oleh praktisi HR`) are off by default?

**Success criteria:** Completes sign-up/sign-in and reaches `/dashboard` without moderator intervention.

---

## Task 2 — Set Up a Live Practice Session (`/dashboard` → `/practice`)

**Prompt:**
> "Sekarang atur sesi latihan wawancara **Live** untuk posisi **Frontend developer** (atau peran IT yang paling sesuai denganmu), tingkat **Fresh graduate**, set pertanyaan **Perilaku (STAR)**, lalu lanjut ke tahap pemeriksaan perangkat."

**What to observe:**
- Do they use the role/level/question-set descriptions (*"Cocok untuk..."*) to understand what **Perilaku (STAR)** means?
- Do they notice the sticky **Ringkasan sesi**, quota note, and why-we-analyse / STAR copy?
- Are the Indonesian/English labels clear and natural?

**Success criteria:** Selects all 5 options and clicks **"Lanjut ke kalibrasi"** to reach `/practice/check`.

---

## Task 3 — Device Check & 5-Second Calibration (`/practice/check`)

**Prompt:**
> "Pastikan kamera, mikrofon, dan pencahayaanmu siap, lalu selesaikan kalibrasi sebelum masuk ke ruang wawancara."

**What to observe:**
- Do they understand the 4 readiness badges (`Kamera`, `Mikrofon`, `Pencahayaan`, `Koneksi internet`) and the voice test meter?
- Is the face-guide position clear?
- Do they understand why **"Mulai wawancara"** is disabled before the 5-second calibration finishes (QA item C4)?
- Does WebGPU/CPU calibration finish smoothly?

**Success criteria:** Completes the 5-second calibration and clicks **"Mulai wawancara"**.

---

## Task 4 — Answer Questions in the Live Interview Room (`/practice/room`)

**Prompt:**
> "Kamu sekarang berada di ruang wawancara. Pahami panduannya, jawab pertanyaan pertama secara singkat (sekitar 20–30 detik), coba gunakan fitur ulangi atau lewati jika perlu, lalu selesaikan sesi sampai laporan muncul."

*(Moderator note: let them answer Q1 fully, and they can skip Q2 and Q3 or answer briefly to keep the session within 35 minutes.)*

**What to observe:**
- Does the first-time guide (**"Cara kerja ruang wawancara"**) make the controls clear? (Previously the hardest task for 4/11 prototype testers.)
- Do they understand the 15-second prep countdown vs. recording timer?
- Do they notice and understand the live hint badge (**"Bagus"** / **"Perhatikan"**) without feeling distracted?
- Are **"Selesai dan analisis"**, **"Ulangi jawaban"**, and **"Lewati pertanyaan"** unambiguous?

**Success criteria:** Completes Q1, navigates remaining questions, and transitions to `/report/[id]`.

---

## Task 5 — Read & Interpret the Feedback Report (`/report/[id]`)

**Prompt:**
> "Ini laporan hasil latihanmu. Coba baca bagian teratas sampai bawah, lalu ceritakan: menurutmu apa hal utama yang harus kamu perbaiki di latihan berikutnya?"

**What to observe:**
- Do they immediately see **"Fokus latihan berikutnya"** at the top and understand the 1–3 prioritized steps?
- Do they understand the **Pace Meter**, **Timecode Tape** markers, and underlined filler words in the transcript?
- Do they notice the practice disclaimer (*bukan prediksi hasil wawancara kerja*) and the STAR scoring note?
- Do they understand that **Senyum** is feedback only and not part of the score?

**Success criteria:** Correctly identifies their top next improvement area and understands at least one timecoded feedback marker.

---

## Task 6 — Find Privacy Controls & Try Upload Mode (`/privacy`, `/upload`)

**Prompt:**
> "Terakhir, ada dua hal cepat:
> 1. Coba cari di mana kamu bisa mengatur persetujuan data atau menghapus akunmu.
> 2. Buka pengaturan sesi baru dan pilih mode **Unggah: rekaman video**, lalu lihat halaman unggahnya (atau unggah klip contoh yang sudah disiapkan)."

**What to observe:**
- Can they find **Privasi dan data** quickly in the sidebar/account area? (Prototype test scored 3.8/5 on data comfort.)
- On `/upload`, are the file limits (**MP4, MOV, WebM, maks. 50 MB, 3 menit**), confirmation checkboxes, and upload progress bar clear?

**Success criteria:** Locates `/privacy` and reaches `/upload` (and uploads the sample clip if time permits).

---

## Observer Scoring Sheet (Per Participant)

| Task | Outcome (`Pass` / `Friction` / `Fail`) | Time (approx.) | Key Observation / Quote |
|---|---|---|---|
| T1: Landing & Sign-up | | | |
| T2: Session Setup | | | |
| T3: Device Check & Calibration | | | |
| T4: Live Interview Room | | | |
| T5: Feedback Report | | | |
| T6: Privacy & Upload Mode | | | |
