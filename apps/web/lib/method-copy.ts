import { defineCopy } from "@/lib/i18n/locale";

// Lecturer feedback at the MVP review (KAN-84): say what EchoCV gives, why it listens to how people
// speak, and that answer content is scored with the STAR method. Shared so every page says it the same way.
export const METHOD_COPY = defineCopy({
  id: {
    star: "Program ini menggunakan metode STAR (Situasi, Tugas, Aksi, Hasil) untuk menilai isi jawaban.",
    style: "Kami mendeteksi gaya bicara Anda untuk membantu meningkatkan kompetensi wawancara Anda.",
    getTitle: "Yang Anda dapatkan",
    get: [
      ["Umpan balik visual", "Kontak mata, senyum, postur dan bahasa tubuh, dibaca dari kamera di perangkat Anda."],
      ["Umpan balik suara", "Tempo bicara, kata pengisi, jeda panjang dan intonasi, dengan penanda waktu."],
      ["Penilaian isi jawaban", "Struktur STAR, relevansi dan kejelasan, beserta saran perbaikan."],
      ["Ringkasan dan langkah berikutnya", "Satu ringkasan singkat, lalu tiga hal yang paling perlu dilatih."],
    ] as [string, string][],
  },
  en: {
    star: "This program uses the STAR method (Situation, Task, Action, Result) to score answer content.",
    style: "We detect your speaking style to help you build your interview skills.",
    getTitle: "What you get",
    get: [
      ["Visual feedback", "Eye contact, smile, posture and body language, read from the camera on your device."],
      ["Voice feedback", "Speaking pace, filler words, long pauses and intonation, with time markers."],
      ["Answer content scoring", "STAR structure, relevance and clarity, with suggestions to improve."],
      ["Summary and next steps", "One short summary, then the three things most worth practising."],
    ],
  },
});
