# Beta testing guide

> **Team note (not part of the guide).**
> - **Placeholder:** replace `[tautan grup chat]` and `[group chat link]` in the HTML source, then
>   build the PDF again. This repository is public, so keep a real invite link out of any commit.
> - **Give testers the PDF:** [EchoCV-Testing-Guide.pdf](pdf/EchoCV-Testing-Guide.pdf). It is printed
>   from [testing-guide.html](pdf/src/testing-guide.html) with Microsoft Edge (Print, Save as PDF,
>   headers and footers off, background graphics on).
> - **Version:** `v1.1, 2026-12-14`. If the steps change, change this file and the HTML source
>   together and bump the version in both.
> - **Test card:** the card details come from the
>   [Midtrans sandbox documentation](https://docs.midtrans.com/docs/testing-payment-on-sandbox).

---

## Panduan Pengujian Beta EchoCV (Bahasa Indonesia)

Terima kasih sudah membantu menguji EchoCV, teman latihan wawancara kerja untuk mahasiswa dan
lulusan baru. Anda akan mencoba aplikasinya dengan langkah-langkah di bawah, lalu mengisi satu
formulir. Yang diuji adalah aplikasinya, bukan kemampuan wawancara Anda, jadi tidak ada jawaban yang
salah.

For the English version, go to [EchoCV Beta Testing Guide (English)](#echocv-beta-testing-guide-english).

**Aplikasi:** <https://echocv.ked.my.id>\
**Formulir umpan balik:** <https://forms.gle/GcFC94pgGpnVWa3v7>\
**Bantuan:** Grup chat penguji: `[tautan grup chat]`\
**Gelombang 1:** Rabu 16 sampai Minggu 20 Desember 2026, sekitar 60 menit. Jalankan semua tahap di
bawah. Boleh dibagi ke beberapa hari.\
**Gelombang 2:** Rabu 23 sampai Kamis 24 Desember 2026, sekitar 30 menit. Uji lagi bagian yang gagal
atau sudah diperbaiki.\
**Versi panduan:** v1.1 (14 Desember 2026)

### 1. Sebelum mulai

- Anda berusia 18 tahun atau lebih.
- Anda sudah menandatangani formulir persetujuan yang dikirim tim EchoCV.
- Siapkan laptop atau komputer dengan webcam dan mikrofon, serta koneksi internet yang stabil.
- Pakai Chrome atau Edge versi terbaru. Jika biasanya memakai Safari 18 atau Firefox 125 ke atas,
  silakan pakai browser itu.
- Pakai email yang bisa Anda buka saat menguji, karena kode masuk dikirim ke sana.
- Pilih ruangan yang tenang dengan cahaya ke arah wajah.
- Siapkan HP untuk merekam satu video jawaban. Panduan ini juga lebih mudah diikuti jika dibuka di
  HP.

### 2. Yang perlu Anda ketahui

- Di mode Live, video Anda dianalisis di dalam browser dan tidak pernah dikirim ke server. Yang
  dikirim hanya suara dan angka hasil analisis. Videonya disimpan hanya di browser Anda selama 7
  hari agar bisa diputar di laporan, dan dihapus saat Anda keluar dari akun.
- Di mode Unggah, video Anda dikirim ke server. Rekaman suara dan video unggahan disimpan 7 hari,
  lalu dihapus otomatis. Suara bisa disimpan lebih lama hanya jika Anda menyalakan pelatihan model
  atau penilaian HR.
- Skor adalah umpan balik latihan, bukan prediksi hasil wawancara kerja.
- Saat menjawab, jangan menyebut data pribadi orang lain atau rahasia perusahaan.
- Paket Gratis punya 3 sesi Live. Satu sesi terpakai setiap kali Anda menekan "Lanjut ke kalibrasi",
  walaupun sesinya tidak selesai. Urutan tahap di bawah sudah pas dengan kuota itu. Untuk kembali ke
  sesi yang belum selesai, tekan "Lanjutkan" di beranda.

### 3. Cara menandai hasil

Setiap skenario punya kode, misalnya F01-01, yang sama dengan kode di formulir. Catat hasil setiap
skenario sambil menguji, karena formulir diisi di akhir gelombang.

- **Berhasil:** hasilnya sama dengan yang tertulis di panduan.
- **Berhasil dengan kesulitan:** akhirnya berhasil, tetapi Anda bingung, mencoba berkali-kali atau
  perlu bantuan.
- **Gagal:** hasilnya berbeda, atau skenario tidak bisa diselesaikan.
- **Belum dicoba:** Anda tidak menjalankan skenario itu.

### 4. Gelombang 1: langkah pengujian

#### Tahap 1: Halaman depan dan akun

##### F01-01 Kesan pertama

1. Buka <https://echocv.ked.my.id> di jendela browser baru.
2. Baca halaman dari atas sampai bawah tanpa masuk.
3. Sebutkan dalam satu kalimat apa yang dilakukan EchoCV.

**Hasil yang benar:** Anda paham fungsi EchoCV tanpa bantuan, serta menemukan tombol "Mulai latihan"
dan catatan privasi mode Live.

##### F01-02 Contoh laporan interaktif

1. Gulir ke contoh laporan.
2. Tekan "Putar", lalu ketuk dua tanda di garis waktu.
3. Ulangi di HP.

**Hasil yang benar:** Penanda waktu bergerak dan setiap tanda menampilkan kiat. Tampilan tetap rapi
di laptop dan HP.

##### F02-01 Membuat akun

1. Tekan "Mulai latihan" dan buka tab "Daftar".
2. Isi email dan kata sandi minimal 10 karakter, lalu tekan "Lanjut".
3. Ketik kode 6 angka dari email.
4. Isi empat langkah profil sambil menjalankan F02-02, lalu tekan "Buat akun".

**Hasil yang benar:** Kode datang dalam satu menit, akun dibuat dan beranda terbuka. Pelatihan model
dan penilaian HR tidak aktif kecuali Anda menyalakannya.

##### F02-02 Aturan usia dan persetujuan

1. Di langkah tanggal lahir, isi tanggal yang membuat usia Anda 17 tahun, lalu coba lanjut.
2. Isi tanggal lahir yang benar. Di langkah terakhir, coba buat akun tanpa menyetujui analisis
   jawaban.

**Hasil yang benar:** Usia di bawah 18 tahun ditolak dengan pesan yang jelas. Akun tidak bisa dibuat
tanpa persetujuan analisis.

##### F03-01 Ganti bahasa dan tema

1. Tekan "EN", lalu "ID", di bagian bawah menu samping.
2. Tekan ikon bulan untuk mengganti tema.
3. Muat ulang halaman.

**Hasil yang benar:** Menu dan pesan berganti bahasa, tema berubah, dan pilihan terakhir tetap sama
setelah halaman dimuat ulang.

##### F04-01 Membaca beranda

Di beranda, cari berapa sesi Live dan Unggah yang tersisa.

**Hasil yang benar:** Paket Gratis menampilkan 3 sesi Live per bulan dan tanpa mode Unggah.

#### Tahap 2: Latihan cepat (sesi Live ke-1)

##### F04-02 Latihan cepat

1. Di beranda, tekan "Latihan cepat: perkenalkan diri".
2. Pilih peran dan tingkat pengalaman, lalu tekan "Lanjut ke kalibrasi".
3. Izinkan kamera dan mikrofon, ikuti pemeriksaan perangkat, lalu tekan "Mulai wawancara".
4. Jawab satu pertanyaan, tekan "Selesai dan analisis", lalu selesaikan sesi.

**Hasil yang benar:** Sesi berisi satu pertanyaan, laporannya terbuka, dan kuota Live berkurang
satu.

#### Tahap 3: Satu sesi lengkap (sesi Live ke-2)

##### F05-02 Pilihan yang belum lengkap dan kata yang dihindari

1. Tekan "Latihan baru" di menu samping.
2. Biarkan set pertanyaan kosong, lalu coba tekan "Lanjut ke kalibrasi".
3. Di bagian bawah halaman, buka "Kata yang sebaiknya dihindari saat wawancara".

**Hasil yang benar:** Halaman tidak berlanjut sebelum semua pilihan diisi. Daftar kata berisi
ungkapan yang perlu dihindari dan penggantinya.

##### F05-01 Mengatur sesi Live

1. Ketik bidang dan peran Anda, atau ketuk salah satu saran.
2. Pilih "Fresh graduate", "Perilaku (STAR)", "Bahasa Indonesia" dan "Live: rekam sekarang".
3. Baca ringkasan sesi, lalu tekan "Lanjut ke kalibrasi".

**Hasil yang benar:** Ringkasan menampilkan semua pilihan, perkiraan durasi dan sisa sesi, lalu
halaman periksa perangkat terbuka.

##### F06-02 Kamera diblokir dan kiat ruangan

1. Di halaman periksa perangkat, blokir akses kamera lewat ikon di bilah alamat browser.
2. Izinkan lagi, lalu tekan "Coba lagi".
3. Jika bisa, coba di tempat yang lebih gelap atau lebih bising, dan pakai kacamata jika Anda
   memakainya.

**Hasil yang benar:** Saat kamera diblokir, muncul langkah perbaikan yang jelas. Kiat tentang
cahaya, suara, latar, kacamata dan pakaian hanya berupa saran dan tidak menghentikan sesi.

##### F06-01 Periksa perangkat dan kalibrasi

1. Tunggu sampai empat lencana menjadi hijau.
2. Ucapkan satu kalimat sampai tes suara lulus.
3. Posisikan wajah di dalam oval, tekan "Mulai kalibrasi", lalu tatap lensa kamera selama 5 detik.
4. Tekan "Mulai wawancara".

**Hasil yang benar:** Semua lencana hijau, tes suara lulus, dan "Mulai wawancara" baru bisa ditekan
setelah kalibrasi selesai.

##### F07-01 Menjawab tiga pertanyaan

1. Baca pertanyaan pertama dan biarkan 15 detik waktu persiapan habis.
2. Jawab selama 30 sampai 90 detik sambil melihat kamera.
3. Tekan "Selesai dan analisis".
4. Jawab pertanyaan kedua dan ketiga dengan cara yang sama.
5. Siapkan stopwatch untuk F13-02, lalu tekan "Selesaikan sesi".

**Hasil yang benar:** Waktu di bagian atas menghitung mundur, lalu menjadi merah dan berbunyi di 5
detik terakhir persiapan. Perekaman mulai sendiri setelah 15 detik, jawaban dianalisis di latar
belakang, dan laporan terbuka setelah sesi selesai.

##### F13-02 Waktu sampai laporan terbuka

Hitung berapa detik dari menekan "Selesaikan sesi" sampai laporan terbuka. Catat angkanya untuk
bagian B formulir.

**Hasil yang benar:** Laporan terbuka dalam sekitar satu menit.

#### Tahap 4: Membaca laporan

##### F09-01 Membaca laporan

1. Baca ringkasan dan "Fokus latihan berikutnya".
2. Catat hal pertama yang perlu Anda latih untuk bagian D formulir.

**Hasil yang benar:** Anda tahu apa yang perlu dilatih lebih dulu. Laporan menyebutkan bahwa skor
hanya umpan balik latihan, serta senyum dan pakaian tidak dihitung dalam skor.

##### F09-02 Garis waktu, pemutaran dan transkrip

1. Buka satu pertanyaan di laporan, lalu tekan satu tanda di garis waktu.
2. Jika ada bagian yang terlalu cepat, tekan "Putar".
3. Cari kata pengisi, misalnya "eee", di transkrip.

**Hasil yang benar:** Tanda membuka kiat pada detik itu, pemutaran menampilkan video jawaban Anda
beserta suaranya, dan kata pengisi digarisbawahi. Di browser lain, atau setelah Anda keluar dari
akun, hanya suara yang diputar.

##### F09-03 Kata yang dihindari dan email laporan

1. Di bagian bawah laporan, buka "Kata yang sebaiknya dihindari saat wawancara".
2. Tekan "Email laporan". Emailnya tidak perlu dikirim.

**Hasil yang benar:** Ungkapan yang Anda ucapkan diberi lencana "Terdengar di jawaban Anda", dan
aplikasi email terbuka dengan ringkasan laporan.

#### Tahap 5: Ulang, lewati dan koneksi terputus (sesi Live ke-3)

Buat sesi Live baru seperti di Tahap 3. Ketiga pertanyaannya dipakai untuk tiga skenario berikut,
jadi baca semuanya dulu.

##### F07-02 Mengulang dan melewati

1. Di pertanyaan 1, tekan "Ulangi jawaban", lalu jawab lagi.
2. Di pertanyaan 2, tekan "Lewati pertanyaan".
3. Setelah pertanyaan 3, tekan "Jawab sekarang" untuk menjawab pertanyaan yang dilewati.

**Hasil yang benar:** Jawaban hanya bisa diulang satu kali per pertanyaan. Pertanyaan yang dilewati
bisa dijawab sebelum sesi selesai.

##### F07-03 Petunjuk langsung dan batas 3 menit

1. Saat menjawab pertanyaan 1, alihkan pandangan dari layar beberapa detik, lalu duduk membungkuk.
2. Saat menjawab pertanyaan yang tadi dilewati, terus bicara sampai lewat 3 menit.

**Hasil yang benar:** Muncul catatan singkat untuk melihat kamera atau duduk tegak. Waktu menjadi
merah dan berbunyi dua kali saat tersisa 15 detik, lalu berbunyi setiap detik di 5 detik terakhir.
Perekaman berhenti sendiri di menit ke-3 dan jawaban terkirim.

##### F07-04 Koneksi terputus

1. Di pertanyaan 3, matikan Wi-Fi tepat sebelum menekan "Selesai dan analisis".
2. Nyalakan Wi-Fi, lalu tekan "Coba kirim lagi".

**Hasil yang benar:** Jawaban tidak hilang. Halaman memberi tahu bahwa jawaban belum terkirim, dan
pengiriman ulang berhasil.

##### F10-01 Riwayat dan kemajuan

1. Buka "Riwayat sesi", lalu buka lagi salah satu laporan lama.
2. Buka "Kemajuan".

**Hasil yang benar:** Sesi terbaru ada di atas, laporan lama bisa dibuka, dan "Kemajuan" menampilkan
tren skor serta rata-rata setiap aspek.

#### Tahap 6: Paket dan mode Unggah

Flash Pass berlaku 24 jam, jadi selesaikan seluruh tahap ini dalam 24 jam setelah membelinya.

##### F11-01 Membeli Flash Pass dalam mode uji

1. Buka "Paket", lalu tekan "Beli Flash Pass".
2. Periksa ringkasan, lalu tekan "Bayar dengan Midtrans".
3. Pilih pembayaran dengan kartu, lalu isi data kartu uji di bawah.
4. Tunggu di halaman konfirmasi sampai paket aktif.

| Data kartu uji | Isi |
| --- | --- |
| Nomor kartu | 4811 1111 1111 1114 |
| Masa berlaku | 01/30 |
| CVV | 123 |
| Kode OTP | 112233 |

**Hasil yang benar:** Paket aktif, beranda menampilkan kuota 5 sesi Live dan 1 sesi Unggah, dan
pembayaran tercatat di riwayat.

> **Penting:** jangan memindai kode QR atau membayar dengan kartu, aplikasi bank atau e-wallet
> sungguhan. Halaman ini hanya mode uji, dan uang yang dikirim lewat aplikasi sungguhan mungkin
> tidak bisa kembali.

##### F11-02 Status paket

Di halaman "Paket", tekan "Lihat status paket dan riwayat pembayaran".

**Hasil yang benar:** Paket saat ini, waktu berakhirnya dan pembayaran Anda ditampilkan.

##### F08-02 Berkas yang ditolak

1. Buat sesi baru dengan "Unggah: rekaman video", lalu tekan "Lanjut ke unggah".
2. Seret berkas yang bukan video ke halaman, misalnya foto atau PDF.
3. Pilih video yang lebih besar dari 50 MB atau lebih panjang dari 3 menit.
4. Pilih video pendek tanpa wajah atau tanpa suara, centang kedua kotak, lalu tekan "Mulai
   analisis".

**Hasil yang benar:** Setiap berkas ditolak dengan alasan yang Anda pahami.

##### F08-01 Mengunggah rekaman jawaban

1. Dengan HP, rekam jawaban Anda selama 30 sampai 90 detik, lalu pindahkan videonya ke laptop.
2. Di sesi Unggah yang sama, pilih video itu, centang kedua kotak, lalu tekan "Mulai analisis".
3. Setelah unggahan selesai, tutup halaman, lalu buka lagi lewat "Riwayat sesi".
4. Tekan "Lewati pertanyaan" untuk pertanyaan lain, lalu tunggu laporannya.

**Hasil yang benar:** Kemajuan unggahan terlihat, analisis tetap berjalan saat halaman ditutup, dan
laporan menyebutkan bahwa mode Unggah sedikit kurang presisi.

##### F13-01 Laptop tanpa kartu grafis (opsional)

Jalankan skenario ini jika laptop Anda tidak punya kartu grafis, atau jika Anda bisa mematikan
akselerasi hardware di pengaturan browser. Buat satu sesi Live lagi dengan kuota Flash Pass, lalu
ulangi F06-01 dan F07-01. Jika tidak, tandai "Belum dicoba".

**Hasil yang benar:** EchoCV memberi tahu bahwa analisis berjalan di CPU, gambar kamera tetap
lancar, dan sesi berakhir dengan laporan.

#### Tahap 7: Akun Anda

##### F12-01 Menemukan pengaturan privasi

Mulai dari beranda. Tanpa bantuan, cari tempat untuk mengubah persetujuan dan menghapus akun.
Akunnya jangan dihapus.

**Hasil yang benar:** Anda menemukannya dalam sekitar 30 detik.

##### F12-02 Persetujuan, kata sandi dan unduh data

1. Di halaman yang sama, nyalakan "Pelatihan model", lalu matikan lagi. Setelah itu, atur sesuai
   pilihan Anda di formulir persetujuan.
2. Tekan "Ubah kata sandi" dan selesaikan dengan kode dari email.
3. Tekan "Unduh salinan data (PDF)".

**Hasil yang benar:** Setiap perubahan tersimpan. PDF berisi akun, persetujuan, riwayat dan skor
Anda, tanpa rekaman.

##### F02-03 Masuk lagi dan atur ulang kata sandi

1. Tekan "Keluar".
2. Masuk lagi dengan email, kata sandi dan kode dari email. Centang "Ingat saya di perangkat ini".
3. Keluar lagi, tekan "Lupa kata sandi?", lalu buat kata sandi baru.

**Hasil yang benar:** Semua langkah berhasil, dan Anda bisa masuk dengan kata sandi baru.

##### F02-04 Masuk dengan Google

Di browser lain, tekan "Lanjutkan dengan Google".

**Hasil yang benar:** Anda masuk dengan Google dan sampai di langkah profil atau beranda.

Mohon jangan menghapus akun Anda sampai beta selesai pada 27 Desember, agar hasil pengujian tetap
bisa dibaca. Jika ingin berhenti ikut serta, Anda tetap boleh menghapusnya kapan saja.

### 5. Mengisi formulir

Di akhir setiap gelombang, buka <https://forms.gle/GcFC94pgGpnVWa3v7>, isi nama lengkap Anda di
pertanyaan pertama, lalu pilih "Hasil gelombang".

- **Bagian A:** status, laptop, sistem operasi, browser dan bahasa wawancara yang Anda uji.
- **Bagian B:** hasil setiap skenario, hal yang membuatnya sulit, dan waktu dari F13-02.
- **Bagian C:** 10 pernyataan tentang kemudahan penggunaan, dari 1 (sangat tidak setuju) sampai 5
  (sangat setuju).
- **Bagian D:** empat penilaian, dan hal pertama yang perlu Anda latih dari F09-01.
- **Bagian E:** tiga pertanyaan terbuka. Boleh dikosongkan, tetapi jawaban Anda sangat membantu.

### 6. Melaporkan masalah

Jika ada yang rusak, laporkan saat itu juga. Buka formulir yang sama dan pilih "Laporkan masalah".
Satu kiriman untuk satu masalah. Contoh laporan yang baik:

| Isian | Contoh |
| --- | --- |
| Judul | Tombol "Coba kirim lagi" tidak bereaksi setelah Wi-Fi menyala. |
| Skenario dan halaman | F07-04, /practice/room |
| Perangkat dan browser | Laptop Asus VivoBook, Windows 11, Chrome 131 |
| Langkah-langkah | Wi-Fi dimatikan, tekan "Selesai dan analisis", Wi-Fi dinyalakan, tekan "Coba kirim lagi". |
| Hasil yang diharapkan | Jawaban terkirim dan sesi berlanjut. |
| Yang terjadi | Tidak ada perubahan. Pesan di layar: "Jawaban belum terkirim." |

Anda boleh menambahkan tautan Google Drive ke tangkapan layar. Pastikan tautannya bisa dibuka tim,
dan tidak ada wajah, email atau data pribadi di gambar.

### 7. Gelombang 2: uji ulang

1. Baca pesan tim di grup chat tentang apa yang sudah diperbaiki.
2. Ulangi skenario yang gagal di gelombang 1 dan skenario yang sudah diperbaiki.
3. Jika sesi Live sudah habis, beli Flash Pass lagi dengan kartu uji yang sama. Setelah Flash Pass
   berakhir, semua sesi bulan Desember dihitung ke kuota Gratis, jadi kuota itu biasanya sudah
   habis.
4. Isi formulir lagi dengan "Hasil gelombang". Tandai "Belum dicoba" untuk skenario yang tidak Anda
   ulangi.

Baru bergabung di gelombang 2? Jalankan semua tahap di Gelombang 1.

### 8. Jika ada kendala

| Kendala | Yang bisa dilakukan |
| --- | --- |
| Kode email tidak datang | Periksa folder spam, lalu tekan "Kirim ulang kode" setelah satu menit. |
| Kamera atau mikrofon belum siap | Izinkan aksesnya di bilah alamat browser, tutup aplikasi lain yang memakai kamera, lalu tekan "Coba lagi". |
| Tes suara atau kalibrasi tidak lulus | Dekatkan diri ke mikrofon, hadapkan wajah ke cahaya, lalu ulangi. |
| Laporan lama terbuka | Tunggu sampai satu menit. Jika belum terbuka, laporkan lewat formulir. |
| Paket belum aktif setelah membayar | Tunggu sebentar, lalu tekan "Periksa status paket". |
| Masih buntu | Tandai skenarionya "Gagal", lanjut ke skenario berikutnya, dan tanyakan di grup chat. |

---

## EchoCV Beta Testing Guide (English)

Thank you for helping to test EchoCV, a job interview practice partner for students and fresh
graduates. You will try the app by following the steps below, then fill in one form. We are testing
the app, not your interview skills, so there are no wrong answers.

**App:** <https://echocv.ked.my.id>\
**Feedback form:** <https://forms.gle/GcFC94pgGpnVWa3v7>\
**Help:** Tester group chat: `[group chat link]`\
**Wave 1:** Wednesday 16 to Sunday 20 December 2026, about 60 minutes. Run every stage below. You
can split it over several days.\
**Wave 2:** Wednesday 23 to Thursday 24 December 2026, about 30 minutes. Test again what failed or
has been fixed.\
**Guide version:** v1.1 (14 December 2026)

### 1. Before you start

- You are 18 or older.
- You have signed the consent form that the EchoCV team sent you.
- Have a laptop or computer with a webcam and a microphone, and a steady internet connection.
- Use the latest Chrome or Edge. If you normally use Safari 18 or Firefox 125 or newer, please use
  that browser.
- Use an email you can open while testing, because the sign-in codes are sent there.
- Choose a quiet room with light on your face.
- Have a phone ready to record one answer video. This guide is also easier to follow if you open it
  on your phone.

### 2. What you should know

- In Live mode, your video is analysed inside your browser and is never sent to the server. Only
  your voice and the analysis numbers are sent. The video is kept only in your browser for 7 days so
  you can play it in the report, and it is deleted when you sign out.
- In Upload mode, your video is sent to the server. Voice recordings and uploaded videos are kept
  for 7 days, then deleted automatically. Your voice is kept longer only if you turn on model
  training or HR rating.
- The score is practice feedback, not a prediction of a job interview result.
- When you answer, do not mention other people's personal data or company secrets.
- The Free plan has 3 Live sessions. One session is used every time you press "Continue to
  calibration", even if you do not finish it. The order of the stages below fits that quota. To go
  back to an unfinished session, press "Continue" on the home page.

### 3. How to mark the results

Every scenario has a code, for example F01-01, which is the same as the code in the form. Note each
result while you test, because you fill in the form at the end of the wave.

- **Pass:** the result matches what this guide says.
- **Pass with difficulty:** it worked in the end, but you were confused, tried several times or
  needed help.
- **Fail:** the result was different, or you could not finish the scenario.
- **Not tried:** you did not run the scenario.

### 4. Wave 1: test steps

#### Stage 1: Landing page and account

##### F01-01 First look

1. Open <https://echocv.ked.my.id> in a new browser window.
2. Read the page from top to bottom without signing in.
3. Say in one sentence what EchoCV does.

**Expected result:** You understand what EchoCV does without help, and you find the "Start
practising" button and the Live mode privacy note.

##### F01-02 Interactive sample report

1. Scroll to the sample report.
2. Press "Play", then tap two marks on the timeline.
3. Repeat on your phone.

**Expected result:** The playhead moves and each mark shows its tip. The layout looks right on the
laptop and the phone.

##### F02-01 Create an account

1. Press "Start practising" and open the "Sign up" tab.
2. Enter an email and a password of at least 10 characters, then press "Next".
3. Type in the 6-digit code from the email.
4. Fill in the four profile steps and run F02-02 on the way, then press "Create account".

**Expected result:** The code arrives within a minute, the account is created and the home page
opens. Model training and HR rating stay off unless you turn them on.

##### F02-02 Age and consent rules

1. On the date of birth step, enter a date that makes you 17, then try to continue.
2. Enter your real date of birth. On the last step, try to create the account without agreeing to
   the answer analysis.

**Expected result:** An age under 18 is refused with a clear message. The account cannot be created
without the analysis consent.

##### F03-01 Switch language and theme

1. Press "ID", then "EN", at the bottom of the side menu.
2. Press the moon icon to change the theme.
3. Reload the page.

**Expected result:** Menus and messages change language, the theme changes, and your last choices
stay after the reload.

##### F04-01 Read the home page

On the home page, find how many Live and Upload sessions you have left.

**Expected result:** The Free plan shows 3 Live sessions a month and no Upload mode.

#### Stage 2: Quick practice (Live session 1)

##### F04-02 Quick practice

1. On the home page, press "Quick practice: introduce yourself".
2. Choose a role and an experience level, then press "Continue to calibration".
3. Allow the camera and microphone, follow the device check, then press "Start the interview".
4. Answer the one question, press "Finish and analyse", then finish the session.

**Expected result:** The session has one question, its report opens, and your Live quota goes down
by one.

#### Stage 3: One full session (Live session 2)

##### F05-02 Missing choices and words to avoid

1. Press "New practice" in the side menu.
2. Leave the question set empty, then try to press "Continue to calibration".
3. At the bottom of the page, open "Words to avoid in an interview".

**Expected result:** The page does not continue until every choice is made. The list shows phrases
to avoid and what to say instead.

##### F05-01 Set up a Live session

1. Type your field and role, or tap one of the suggestions.
2. Choose "Fresh graduate", "Behavioral (STAR)", "Bahasa Indonesia" or "English", and "Live: record
   now".
3. Read the session summary, then press "Continue to calibration".

**Expected result:** The summary shows every choice, the estimated length and the sessions left,
then the device check opens.

##### F06-02 Blocked camera and room tips

1. On the device check page, block the camera from the icon in the browser's address bar.
2. Allow it again, then press "Try again".
3. If you can, try a darker or noisier spot, and wear your glasses if you have them.

**Expected result:** When the camera is blocked, clear steps to fix it appear. Tips about light,
noise, background, glasses and clothing are only suggestions and do not stop the session.

##### F06-01 Device check and calibration

1. Wait until the four badges turn green.
2. Say one sentence until the sound check passes.
3. Put your face inside the oval, press "Start calibration", then look at the camera lens for 5
   seconds.
4. Press "Start the interview".

**Expected result:** All badges are green, the sound check passes, and "Start the interview" can be
pressed only after the calibration is done.

##### F07-01 Answer three questions

1. Read the first question and let the 15 seconds of preparation run out.
2. Answer for 30 to 90 seconds while looking at the camera.
3. Press "Finish and analyse".
4. Answer the second and third questions the same way.
5. Get a stopwatch ready for F13-02, then press "Finish the session".

**Expected result:** The time at the top counts down, then turns red and beeps in the last 5 seconds
of preparation. Recording starts by itself after 15 seconds, answers are analysed in the background,
and the report opens after the session ends.

##### F13-02 Time to the report

Count the seconds from pressing "Finish the session" until the report opens. Write the number down
for part B of the form.

**Expected result:** The report opens within about a minute.

#### Stage 4: Read the report

##### F09-01 Read the report

1. Read the summary and "What to practise next".
2. Write down the first thing you should practise, for part D of the form.

**Expected result:** You know what to practise first. The report says that the score is only
practice feedback, and that smile and clothing are not part of it.

##### F09-02 Timeline, playback and transcript

1. Open one question in the report, then press a mark on the timeline.
2. If there is a part that was too fast, press "Play".
3. Find a filler word, for example "um", in the transcript.

**Expected result:** The mark opens the tip for that second, the playback shows the video of your
answer with its sound, and filler words are underlined. In another browser, or after you sign out,
only the sound is played.

##### F09-03 Words to avoid and Email report

1. At the bottom of the report, open "Words to avoid in an interview".
2. Press "Email report". You do not need to send the email.

**Expected result:** Phrases you said have the "Heard in your answers" badge, and your email app
opens with a summary of the report.

#### Stage 5: Restart, skip and lost connection (Live session 3)

Set up a new Live session as in Stage 3. Its three questions are used for the next three scenarios,
so read all of them first.

##### F07-02 Restart and skip

1. On question 1, press "Restart answer", then answer again.
2. On question 2, press "Skip question".
3. After question 3, press "Answer now" to answer the skipped question.

**Expected result:** An answer can be restarted only once per question. A skipped question can be
answered before the session ends.

##### F07-03 Live hints and the 3-minute limit

1. While answering question 1, look away from the screen for a few seconds, then slouch.
2. While answering the question you skipped, keep talking past 3 minutes.

**Expected result:** A short notice reminds you to look at the camera or sit up. The time turns red
and beeps twice when 15 seconds are left, then beeps every second in the last 5 seconds. Recording
stops by itself at 3 minutes and the answer is sent.

##### F07-04 Lost connection

1. On question 3, turn the Wi-Fi off just before you press "Finish and analyse".
2. Turn the Wi-Fi on, then press "Try sending again".

**Expected result:** The answer is not lost. The page says it was not sent, and sending it again
works.

##### F10-01 History and progress

1. Open "Session history", then open one of your earlier reports again.
2. Open "Progress".

**Expected result:** The newest session is at the top, earlier reports open, and "Progress" shows
your score trend and the average of each aspect.

#### Stage 6: Plans and Upload mode

The Flash Pass lasts 24 hours, so finish this whole stage within 24 hours of buying it.

##### F11-01 Buy the Flash Pass in test mode

1. Open "Plans", then press "Buy Flash Pass".
2. Check the summary, then press "Pay with Midtrans".
3. Choose to pay by card, then enter the test card details below.
4. Wait on the confirmation page until the plan is active.

| Test card details | Value |
| --- | --- |
| Card number | 4811 1111 1111 1114 |
| Expiry date | 01/30 |
| CVV | 123 |
| OTP code | 112233 |

**Expected result:** The plan is active, the home page shows 5 Live sessions and 1 Upload session,
and the payment is in your history.

> **Important:** do not scan the QR code or pay with a real card, bank app or e-wallet. This page is
> only a test mode, and money sent from a real app may not be returned.

##### F11-02 Plan status

On the "Plans" page, press "See plan status and payment history".

**Expected result:** Your current plan, its end time and your payment are shown.

##### F08-02 Refused files

1. Set up a new session with "Upload: a video recording", then press "Continue to upload".
2. Drag a file that is not a video onto the page, for example a photo or a PDF.
3. Choose a video that is over 50 MB or longer than 3 minutes.
4. Choose a short video with no face or no voice, tick both boxes, then press "Start analysis".

**Expected result:** Each file is refused with a reason you understand.

##### F08-01 Upload a recorded answer

1. With your phone, record your answer for 30 to 90 seconds, then move the video to your laptop.
2. In the same Upload session, choose that video, tick both boxes, then press "Start analysis".
3. After the upload finishes, close the page, then open it again from "Session history".
4. Press "Skip question" for the other questions, then wait for the report.

**Expected result:** The upload shows its progress, the analysis keeps running while the page is
closed, and the report says that Upload mode is a little less precise.

##### F13-01 Laptop without a graphics card (optional)

Run this scenario if your laptop has no graphics card, or if you can turn off hardware acceleration
in your browser settings. Set up one more Live session with the Flash Pass quota, then repeat F06-01
and F07-01. Otherwise, mark it "Not tried".

**Expected result:** EchoCV says the analysis runs on the CPU, the camera picture stays smooth, and
the session ends with a report.

#### Stage 7: Your account

##### F12-01 Find the privacy controls

Start from the home page. Without help, find where to change your consents and delete your account.
Do not delete the account.

**Expected result:** You find it within about 30 seconds.

##### F12-02 Consents, password and data download

1. On the same page, turn "Model training" on, then off again. After that, set it to what you chose
   in the consent form.
2. Press "Change password" and finish with the code from your email.
3. Press "Download my data (PDF)".

**Expected result:** Every change is saved. The PDF has your account, consents, history and scores,
without recordings.

##### F02-03 Sign in again and reset the password

1. Press "Sign out".
2. Sign in again with your email, password and the code from your email. Tick "Remember me on this
   device".
3. Sign out again, press "Forgot password?", then create a new password.

**Expected result:** Every step works, and you can sign in with the new password.

##### F02-04 Google sign-in

In another browser, press "Continue with Google".

**Expected result:** You sign in with Google and reach the profile steps or the home page.

Please do not delete your account until the beta ends on 27 December, so that we can still read the
test results. If you want to stop taking part, you can still delete it at any time.

### 5. Fill in the form

At the end of each wave, open <https://forms.gle/GcFC94pgGpnVWa3v7>, write your full name in the
first question, then choose "Wave results".

- **Part A:** your status, laptop, operating system, browser and the interview language you tested.
- **Part B:** the result of each scenario, what made it difficult, and the time from F13-02.
- **Part C:** 10 statements about how easy the app is to use, from 1 (strongly disagree) to 5
  (strongly agree).
- **Part D:** four ratings, and the first thing you should practise from F09-01.
- **Part E:** three open questions. You can leave them empty, but your answers help us a lot.

### 6. Report a problem

If something breaks, report it right away. Open the same form and choose "Report a problem". Send
one response for each problem. An example of a good report:

| Field | Example |
| --- | --- |
| Title | The "Try sending again" button does nothing after the Wi-Fi is back on. |
| Scenario and page | F07-04, /practice/room |
| Device and browser | Asus VivoBook laptop, Windows 11, Chrome 131 |
| Steps | Turned the Wi-Fi off, pressed "Finish and analyse", turned the Wi-Fi on, pressed "Try sending again". |
| Expected result | The answer is sent and the session continues. |
| What happened | Nothing changed. The page still says the answer was not sent. |

You can add a Google Drive link to a screenshot. Make sure the team can open the link, and that the
picture shows no faces, emails or personal data.

### 7. Wave 2: test again

1. Read the team's message in the group chat about what has been fixed.
2. Repeat the scenarios that failed in wave 1 and the scenarios that have been fixed.
3. If you have no Live sessions left, buy the Flash Pass again with the same test card. Once a Flash
   Pass ends, all your December sessions count towards the Free quota, so that quota is usually used
   up.
4. Fill in the form again with "Wave results". Mark "Not tried" for the scenarios you did not
   repeat.

Joining in wave 2 for the first time? Run every stage of Wave 1.

### 8. If you get stuck

| Problem | What to do |
| --- | --- |
| The email code does not arrive | Check your spam folder, then press "Send the code again" after one minute. |
| The camera or microphone is not ready | Allow access in the browser's address bar, close other apps that use the camera, then press "Try again". |
| The sound check or calibration does not pass | Move closer to the microphone, face a light, then try again. |
| The report takes long to open | Wait up to a minute. If it still does not open, report it in the form. |
| The plan is not active after you paid | Wait a moment, then press "Check plan status". |
| You are still stuck | Mark the scenario "Fail", go on to the next one, and ask in the group chat. |
