import rubric from "@echocv/shared/rubric.json";
import speechSettings from "@echocv/shared/speech.json";
import thresholds from "@echocv/shared/thresholds.json";

import type { Language } from "@/lib/db/sessions";
import type { SpeechMetrics } from "@/lib/db/speech";
import type { VisualMetrics } from "@/lib/db/uploads";
import { fillerText, type FeedbackItem, type Report } from "@/lib/scoring/report";
import { findBand, isUnclear, showsUnclearWords, type Band } from "@/lib/scoring/score";
import { clothingSettings, clothingSummary, type ClothingResult } from "@/lib/vision/clothing";
import type { Locale } from "@/lib/i18n/locale";

export type ReportView = Report & {
  answers: {
    answerIndex: number;
    question: string;
    status: string;
    speechMetrics: SpeechMetrics | null;
    visualMetrics: VisualMetrics | null;
    scores: { content?: number; content_feedback?: { strength: string; improvement: string } | null } | null;
    contentStatus?: string | null;
  }[];
};

export type LoadResult = { ok: true; report: ReportView } | { ok: false; status: number | null; message: string };

const LOAD_COPY = {
  id: {
    offline: "Periksa koneksi internet, lalu coba lagi.",
    errors: {
      401: "Masuk dulu untuk membuka laporan ini.",
      404: "Sesi ini tidak ditemukan.",
      409: "Belum ada jawaban yang selesai dianalisis di sesi ini.",
      422: "Data sesi ini belum cukup untuk dinilai.",
    } as Record<number, string>,
    fallback: "Laporan belum bisa dimuat. Coba lagi sebentar lagi.",
  },
  en: {
    offline: "Check your internet connection, then try again.",
    errors: {
      401: "Sign in first to open this report.",
      404: "This session was not found.",
      409: "No answer in this session has finished its analysis yet.",
      422: "This session does not have enough data to score yet.",
    } as Record<number, string>,
    fallback: "The report could not be loaded. Try again in a moment.",
  },
};

function offline(locale: Locale): LoadResult {
  return { ok: false, status: null, message: LOAD_COPY[locale].offline };
}

function failed(status: number, locale: Locale): LoadResult {
  const t = LOAD_COPY[locale];
  return { ok: false, status, message: t.errors[status] ?? t.fallback };
}

async function fetchReport(sessionId: string, rebuild: boolean, fetcher: typeof fetch, locale: Locale): Promise<LoadResult> {
  const get = () => fetcher(`/api/reports?session_id=${sessionId}`).catch(() => null);

  let res = rebuild ? null : await get();
  if (rebuild || res?.status === 404) {
    const built = await fetcher("/api/reports", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ session_id: sessionId }),
    }).catch(() => null);
    if (!built) return offline(locale);
    if (!built.ok) return failed(built.status, locale);
    res = await get();
  }
  if (!res) return offline(locale);
  if (!res.ok) return failed(res.status, locale);
  const report = (await res.json().catch(() => null)) as ReportView | null;
  return report ? { ok: true, report } : failed(500, locale);
}

const inFlight = new Map<string, Promise<LoadResult>>();

export function loadReport(
  sessionId: string,
  rebuild = false,
  fetcher: typeof fetch = fetch,
  locale: Locale = "id",
): Promise<LoadResult> {
  const running = inFlight.get(sessionId);
  if (running) return running;
  const request = fetchReport(sessionId, rebuild, fetcher, locale).finally(() => inFlight.delete(sessionId));
  inFlight.set(sessionId, request);
  return request;
}

export function timecode(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function decimal(value: number) {
  return (Math.round(value * 10) / 10).toString().replace(".", ",");
}

export function fillerTarget(bands: Band[], language: Language): number | null {
  const band = findBand(bands, "fillers", language);
  return band ? Number(band.ideal_high) : null;
}

export type TranscriptPart = { text: string; filler: boolean; unclear: boolean; regional: boolean };

export type TranscriptLine = { atMs: number; parts: TranscriptPart[] };

export function transcriptLines(speech: SpeechMetrics): TranscriptLine[] {
  const lexical = new Set(speech.fillers.filter((f) => f.kind === "lexical").map((f) => f.startMs));
  const markUnclear = showsUnclearWords(speech.words);
  const parts = [
    ...speech.words.map((w) => {
      const filler = lexical.has(w.startMs);
      const regional = !filler && w.regional === true;
      const unclear = markUnclear && !filler && !regional && isUnclear(w);
      return { startMs: w.startMs, text: w.text, filler, regional, unclear };
    }),
    ...speech.fillers
      .filter((f) => f.kind === "vocal")
      .map((f) => ({ startMs: f.startMs, text: fillerText(f.token), filler: true, unclear: false, regional: false })),
  ].sort((a, b) => a.startMs - b.startMs);

  const lines: TranscriptLine[] = [];
  let line: TranscriptLine | null = null;
  for (const { startMs, text, filler, unclear, regional } of parts) {
    if (!line) lines.push((line = { atMs: startMs, parts: [] }));
    line.parts.push({ text, filler, unclear, regional });
    if (/[.?!]$/.test(text)) line = null;
  }
  return lines;
}

function bareWord(text: string): string {
  return text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
}

export function flaggedWords(speech: SpeechMetrics): { unclear: string[]; regional: string[] } {
  const lexical = new Set(speech.fillers.filter((f) => f.kind === "lexical").map((f) => f.startMs));
  const words = speech.words.filter((w) => !lexical.has(w.startMs));
  const unique = (list: string[]) => [...new Set(list.map(bareWord).filter(Boolean))];
  return {
    unclear: showsUnclearWords(speech.words)
      ? unique(words.filter((w) => w.regional !== true && isUnclear(w)).map((w) => w.text))
      : [],
    regional: unique(words.filter((w) => w.regional === true).map((w) => w.text)),
  };
}

export function sessionStats(answers: ReportView["answers"]) {
  const speech = answers.map((a) => a.speechMetrics).filter((s): s is SpeechMetrics => !!s);
  const minutes = speech.reduce((sum, s) => sum + s.durationMs, 0) / 60_000;
  const speechMs = speech.reduce((sum, s) => sum + s.speechMs, 0);
  const fillers = speech.reduce((sum, s) => sum + s.fillers.length, 0);
  const words = speech.reduce((sum, s) => sum + (s.speakingRateWps * s.speechMs) / 1000, 0);
  return {
    fillersPerMinute: minutes > 0 ? fillers / minutes : null,
    longPauses: speech.reduce((sum, s) => sum + s.pauses.filter((p) => p.long).length, 0),
    wordsPerMinute: speechMs > 0 ? Math.round((words * 60_000) / speechMs) : null,
  };
}

export function sessionClothing(
  answers: ReportView["answers"],
  minConfidence: number = clothingSettings.minConfidence,
): ClothingResult | null {
  const weighted = answers
    .map((a) => a.visualMetrics?.clothing)
    .filter((c): c is NonNullable<typeof c> => !!c && c.samples > 0)
    .flatMap((c) => Array.from({ length: c.samples }, () => c.formalProb));
  return clothingSummary(weighted, minConfidence);
}

export function feedbackFor(report: Report, answerIndex: number): FeedbackItem[] {
  return report.feedback.filter((f) => f.answerIndex === answerIndex);
}

export const NEXT_STEPS: Record<string, string> = {
  eye_contact: "Tempelkan catatan kecil di dekat kamera dan lihat ke sana saat menyampaikan poin utama.",
  posture: "Duduk tegak dengan kedua tangan di meja sebelum mulai, lalu pertahankan sampai jawaban selesai.",
  fillers: "Ganti kata pengisi dengan jeda satu napas sebelum kalimat berikutnya.",
  pace: "Ambil jeda singkat di akhir setiap kalimat agar tempo bicara stabil.",
  pauses: "Siapkan poin berikutnya saat masih bicara, dan jaga jeda di bawah dua detik.",
  voice: "Tekankan kata kunci di setiap kalimat agar suara tidak datar.",
  content: "Tutup cerita dengan hasil yang bisa diukur, misalnya waktu yang dihemat.",
};

export const NEXT_STEPS_EN: Record<string, string> = {
  eye_contact: "Stick a small note next to the camera and look at it when you make your main point.",
  posture: "Sit up straight with both hands on the desk before you start, and keep it until the answer ends.",
  fillers: "Replace fillers with a one-breath pause before the next sentence.",
  pace: "Take a short pause at the end of each sentence to keep your pace steady.",
  pauses: "Prepare your next point while you are still talking, and keep pauses under two seconds.",
  voice: "Stress the key word in each sentence so your voice does not sound flat.",
  content: "Close your story with a measurable result, such as the time you saved.",
};

export function nextSteps(locale: Locale = "id"): Record<string, string> {
  return locale === "en" ? NEXT_STEPS_EN : NEXT_STEPS;
}
const WEIGHTS = new Map(rubric.dimensions.map((d) => [d.id, d.weight]));

export function focusAreas(report: Pick<ReportView, "dimensionScores" | "answers">, max = 3, locale: Locale = "id") {
  const steps = nextSteps(locale);
  const lost = (d: { id: string; score: number }) => (WEIGHTS.get(d.id) ?? 0) * (100 - d.score);
  const advice = report.answers
    .filter((a) => a.scores?.content !== undefined && a.scores.content_feedback?.improvement)
    .sort((a, b) => a.scores!.content! - b.scores!.content!)[0]?.scores?.content_feedback?.improvement;
  return report.dimensionScores
    .filter((d) => lost(d) > 0)
    .sort((a, b) => lost(b) - lost(a))
    .slice(0, max)
    .map((d) => ({ ...d, nextStep: (d.id === "content" && advice) || steps[d.id] || "" }));
}

export function strongest(report: Pick<ReportView, "dimensionScores" | "answers">): { id: string; score: number } | null {
  const best = report.dimensionScores
    .filter((d) => (WEIGHTS.get(d.id) ?? 0) > 0)
    .sort((a, b) => b.score - a.score)[0];
  return best && !focusAreas(report).some((area) => area.id === best.id) ? best : null;
}

export function hasPendingContent(report: Pick<ReportView, "answers">): boolean {
  return report.answers.some((a) => a.status === "analyzed" && a.contentStatus === "pending");
}

export type FastestWindow = { startMs: number; endMs: number; wordsPerMinute: number; text: string };

export function paceWindows(
  speech: Pick<SpeechMetrics, "words" | "fillers" | "pauses" | "durationMs">,
  windowMs = speechSettings.fastestWindowSeconds * 1000,
): FastestWindow[] {
  if (speech.durationMs < windowMs) return [];
  const lexical = new Set(speech.fillers.filter((f) => f.kind === "lexical").map((f) => f.startMs));
  const words = speech.words.filter((w) => !lexical.has(w.startMs));
  const windows: FastestWindow[] = [];
  for (const first of words) {
    const startMs = Math.min(first.startMs, speech.durationMs - windowMs);
    const endMs = startMs + windowMs;
    const inside = words.filter((w) => w.startMs >= startMs && w.startMs < endMs);
    const silentMs = speech.pauses.reduce(
      (sum, p) => sum + Math.max(0, Math.min(p.endMs, endMs) - Math.max(p.startMs, startMs)),
      0,
    );
    const speakingMs = windowMs - silentMs;
    if (speakingMs <= 0 || !inside.length) continue;
    const wordsPerMinute = Math.round((inside.length * 60_000) / speakingMs);
    windows.push({ startMs, endMs, wordsPerMinute, text: inside.map((w) => w.text.trim()).join(" ") });
  }
  return windows;
}

export function fastestWindow(
  speech: Pick<SpeechMetrics, "words" | "fillers" | "pauses" | "durationMs">,
  windowMs = speechSettings.fastestWindowSeconds * 1000,
): FastestWindow | null {
  let best: FastestWindow | null = null;
  for (const window of paceWindows(speech, windowMs)) {
    if (!best || window.wordsPerMinute > best.wordsPerMinute) best = window;
  }
  return best;
}

export const MAX_FAST_STRETCHES = 5;

export function fastStretches(
  speech: Pick<SpeechMetrics, "words" | "fillers" | "pauses" | "durationMs">,
  highWpm: number,
  windowMs = speechSettings.fastestWindowSeconds * 1000,
  max = MAX_FAST_STRETCHES,
): FastestWindow[] {
  const fast = paceWindows(speech, windowMs)
    .filter((w) => w.wordsPerMinute > highWpm)
    .sort((a, b) => b.wordsPerMinute - a.wordsPerMinute || a.startMs - b.startMs);
  const picked: FastestWindow[] = [];
  for (const window of fast) {
    if (picked.length >= max) break;
    if (picked.every((p) => window.endMs <= p.startMs || window.startMs >= p.endMs)) picked.push(window);
  }
  return picked.sort((a, b) => a.startMs - b.startMs);
}

const EMAIL_COPY = {
  id: {
    subject: "Laporan latihan EchoCV",
    score: (score: number) => `Skor latihan: ${score} dari 100`,
    focus: "Fokus latihan berikutnya:",
    disclaimer: "Skor ini adalah latihan berbasis AI, bukan prediksi hasil wawancara kerja.",
    link: "Laporan lengkap (perlu masuk ke akun EchoCV)",
  },
  en: {
    subject: "EchoCV practice report",
    score: (score: number) => `Practice score: ${score} out of 100`,
    focus: "What to practise next:",
    disclaimer: "This score is AI practice feedback, not a prediction of a job interview result.",
    link: "Full report (sign in to EchoCV to open it)",
  },
};

export function reportEmailHref(
  report: Pick<ReportView, "overallScore" | "dimensionScores" | "answers">,
  title: string,
  url: string,
  labels: Record<string, string>,
  locale: Locale = "id",
): string {
  const t = EMAIL_COPY[locale];
  const lines = [
    `${t.subject}: ${title}`,
    "",
    t.score(report.overallScore),
    ...report.dimensionScores.map((d) => `- ${labels[d.id] ?? d.id}: ${d.score}`),
    "",
    t.focus,
    ...focusAreas(report, 3, locale).map((area, i) => `${i + 1}. ${labels[area.id] ?? area.id}: ${area.nextStep}`),
    "",
    t.disclaimer,
    `${t.link}: ${url}`,
  ];
  return `mailto:?subject=${encodeURIComponent(`${t.subject}: ${title}`)}&body=${encodeURIComponent(lines.join("\n"))}`;
}

/** Back-to-back repeats of the same word ("saya saya"), not counting lexical fillers. */
export function repeatedWords(speech: Pick<SpeechMetrics, "words" | "fillers">): string[] {
  const lexical = new Set(speech.fillers.filter((f) => f.kind === "lexical").map((f) => f.startMs));
  const clean = speech.words
    .filter((w) => !lexical.has(w.startMs))
    .map((w) => w.text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""));
  return clean.filter((w, i) => w && w === clean[i - 1]);
}

const SUMMARY_COPY = {
  id: {
    good: "Wawancara berjalan baik.",
    fair: "Wawancara berjalan cukup baik, dengan beberapa hal untuk diperbaiki.",
    weak: "Wawancara ini masih perlu banyak latihan. Mulai dari satu hal di bawah.",
    improve: (label: string) => `Perlu ditingkatkan: ${label}.`,
    repeats: (n: number, word: string) => `Ada ${n} pengulangan kata, misalnya \u201c${word} ${word}\u201d.`,
    fillers: (rate: string, target: string) => `Kata pengisi ${rate} per menit, di atas target ${target}.`,
    pauses: (n: number) => `${n} jeda panjang lebih dari 2 detik.`,
    fast: (n: number) => `Tempo terlalu cepat di ${n} jawaban.`,
    strong: (label: string) => `Paling kuat: ${label}.`,
  },
  en: {
    good: "The interview went well.",
    fair: "The interview went fairly well, with a few things to improve.",
    weak: "This interview still needs more practice. Start with one thing below.",
    improve: (label: string) => `Needs work: ${label}.`,
    repeats: (n: number, word: string) => `${n} repeated word${n === 1 ? "" : "s"}, for example \u201c${word} ${word}\u201d.`,
    fillers: (rate: string, target: string) => `${rate} filler words per minute, above the target of ${target}.`,
    pauses: (n: number) => `${n} long pause${n === 1 ? "" : "s"} of over 2 seconds.`,
    fast: (n: number) => `Speaking too fast in ${n} answer${n === 1 ? "" : "s"}.`,
    strong: (label: string) => `Strongest: ${label}.`,
  },
};

/**
 * A few plain sentences for the top of the report (lecturer feedback, KAN-81): one verdict, then at
 * most four points, weakest first, so the full breakdown below is optional reading.
 */
export function reportSummary(
  report: Pick<ReportView, "overallScore" | "dimensionScores" | "answers">,
  labels: Record<string, string>,
  fillerTargetPerMinute: number | null,
  locale: Locale = "id",
): { verdict: string; points: string[] } {
  const t = SUMMARY_COPY[locale];
  const verdict = report.overallScore >= 80 ? t.good : report.overallScore >= 60 ? t.fair : t.weak;
  const points = focusAreas(report, 2, locale).map((area) => t.improve(labels[area.id] ?? area.id));

  const speech = report.answers.map((a) => a.speechMetrics).filter((s): s is SpeechMetrics => !!s);
  const repeats = speech.flatMap(repeatedWords);
  if (repeats.length) points.push(t.repeats(repeats.length, repeats[0]));
  const stats = sessionStats(report.answers);
  if (fillerTargetPerMinute !== null && stats.fillersPerMinute !== null && stats.fillersPerMinute > fillerTargetPerMinute) {
    points.push(t.fillers(decimal(stats.fillersPerMinute), decimal(fillerTargetPerMinute)));
  }
  if (stats.longPauses > 0) points.push(t.pauses(stats.longPauses));
  const fast = speech.filter((s) => {
    const window = fastestWindow(s);
    return window !== null && window.wordsPerMinute > thresholds.pace[s.language].wordsPerMinute.high;
  }).length;
  if (fast) points.push(t.fast(fast));

  const best = strongest(report);
  const summary = points.slice(0, best ? 3 : 4);
  if (best) summary.push(t.strong(labels[best.id] ?? best.id));
  return { verdict, points: summary };
}
