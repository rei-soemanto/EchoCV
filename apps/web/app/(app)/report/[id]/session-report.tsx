"use client";

import rubric from "@echocv/shared/rubric.json";
import sessionSettings from "@echocv/shared/session.json";
import speechSettings from "@echocv/shared/speech.json";
import thresholds from "@echocv/shared/thresholds.json";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

import { FastParts, type FastPartsCopy } from "@/components/fast-parts";
import { FeedbackMarker, PaceMeter, TimecodeTape } from "@/components/report-parts";
import { WordsToAvoidTips } from "@/components/words-to-avoid-tips";
import { Badge } from "@/components/ui/badge";
import { estimate, ProgressBar, useElapsed } from "@/components/ui/progress-bar";
import { buttonVariants } from "@/components/ui/button";
import {
  decimal,
  fastestWindow,
  fastStretches,
  feedbackFor,
  flaggedWords,
  focusAreas,
  hasPendingContent,
  loadReport,
  reportSummary,
  reportEmailHref,
  sessionClothing,
  sessionStats,
  strongest,
  timecode,
  transcriptLines,
  type LoadResult,
  type ReportView,
} from "@/lib/report/view";
import { useLocale } from "@/lib/i18n/client";
import { defineCopy, type Locale } from "@/lib/i18n/locale";
import { METHOD_COPY } from "@/lib/method-copy";
import { wordsToAvoid } from "@/lib/scoring/words-to-avoid";

const LABELS: Record<Locale, Record<string, string>> = {
  id: {
    ...Object.fromEntries(rubric.dimensions.map((d) => [d.id, d.label.id])),
    word_choice: "Pilihan kata",
    words_to_avoid: "Kata yang sebaiknya dihindari",
    role_keywords: "Kata kunci peran",
    relevance: "Relevansi",
  },
  en: {
    ...Object.fromEntries(rubric.dimensions.map((d) => [d.id, d.label.en])),
    word_choice: "Word choice",
    words_to_avoid: "Word to avoid",
    role_keywords: "Role keywords",
    relevance: "Relevance",
  },
};

const COPY = defineCopy({
  id: {
    question: (n: number) => `Pertanyaan ${n}`,
    skipped: "Dilewati",
    notAnalysed: "Tidak dianalisis",
    fastest: (seconds: number) => `Bagian tercepat (${seconds} detik):`,
    wpm: (n: number) => `${n} kata per menit`,
    tooFast: "Terlalu cepat",
    fastNote: (high: number) =>
      `Di bagian ini Anda bicara di atas ${high} kata per menit. Ambil napas di akhir kalimat agar tempo turun.`,
    fastOk: "Tempo bagian tercepat ini masih dalam batas yang nyaman.",
    fastParts: {
      title: "Bagian yang terlalu cepat",
      note: "Putar setiap bagian untuk mendengar tempo Anda. Ambil napas di akhir kalimat agar tempo turun.",
      wpm: (n: number) => `${n} kata per menit`,
      tooFast: "Terlalu cepat",
      play: "Putar",
      stop: "Berhenti",
      loading: "Memuat…",
      gone: "Rekaman jawaban ini sudah dihapus otomatis setelah 7 hari, jadi bagian ini tidak bisa diputar lagi.",
      error: "Rekaman tidak bisa diputar. Coba lagi.",
      until: (date: string) => `Rekaman bisa diputar sampai ${date}, lalu dihapus otomatis.`,
      localVideo: "Video ini hanya tersimpan di browser ini dan dihapus saat Anda keluar dari akun.",
      soundOnly:
        "Video latihan Live hanya tersimpan di browser tempat Anda merekamnya, sampai 7 hari atau sampai Anda keluar dari akun. Di sini hanya suara yang bisa diputar.",
      dateLocale: "id-ID",
    } satisfies FastPartsCopy,
    wholeAnswer: "Sepanjang jawaban",
    noNotes: "Tidak ada catatan penyampaian untuk jawaban ini.",
    transcript: "Transkrip",
    tooShort: "Jawaban ini terlalu singkat, jadi isi jawaban diberi skor 0.",
    gaveUp: "Isi jawaban ini belum bisa dinilai setelah beberapa kali percobaan. Skor penyampaian tetap dihitung.",
    good: "Sudah baik",
    better: "Bisa ditingkatkan",
    email: "Email laporan",
    again: "Latihan lagi",
    building: "Menyusun laporan",
    buildingText: "Menyusun laporan. Ini bisa memakan waktu hingga satu menit.",
    retry: "Coba lagi",
    score: "Skor latihan",
    outOf: "dari 100",
    fillers: "Kata pengisi per menit",
    fillerTarget: (n: string) => `target di bawah ${n}`,
    longPauses: "Jeda panjang",
    longPauseUnit: "lebih dari 2 detik",
    content: "Isi jawaban",
    pending: "Ada isi jawaban yang belum dinilai",
    rescore: "Nilai ulang isi jawaban",
    rescoreNote: (n: number) =>
      `Tombol ini hanya muncul ketika evaluasi AI sempat tertunda atau mengalami batas waktu, dan otomatis hilang setelah seluruh jawaban selesai dinilai. Setiap jawaban dinilai paling banyak ${n} kali.`,
    uploadMode: "Mode Unggah: kurang presisi",
    uploadModeText:
      "Skor kontak mata, senyum dan postur di sini kurang presisi dibanding mode Live, karena video unggahan tidak melalui kalibrasi.",
    disclaimer: "Skor ini adalah latihan berbasis AI, bukan prediksi hasil wawancara kerja.",
    focus: "Fokus latihan berikutnya",
    strongest: (label: string, score: string) => `${label} adalah aspek terkuat Anda (${score}). Pertahankan. `,
    startWithOne: "Mulai dari nomor satu; satu perubahan per latihan sudah cukup.",
    areaScore: (score: string) => `Skor ${score} dari 100`,
    pace: "Tempo bicara dan penanda waktu",
    perAspect: "Skor per aspek",
    summary: "Ringkasan",
    smile: "Senyum hanya umpan balik dan tidak dihitung dalam skor latihan.",
    clothingFormal: "Pakaian terlihat formal",
    clothingFormalText: "Pakaian Anda terlihat rapi untuk wawancara.",
    clothingCasual: "Pakaian terlihat kasual",
    clothingCasualText: "Untuk wawancara berikutnya, kemeja berkerah atau blazer memberi kesan lebih rapi.",
    clothingNote: "Pakaian hanya umpan balik dan tidak dihitung dalam skor latihan.",
    unclearWords: "Kata yang mungkin kurang jelas",
    unclearNote: "Cukup banyak kata di jawaban ini yang mungkin kurang jelas terdengar, sehingga skor kejelasan turun. Ucapkan kata-kata ini lebih pelan dan utuh.",
    regionalWords: "Kata bahasa daerah (belum didukung)",
    regionalNote: "EchoCV belum mendukung bahasa daerah, jadi kata ini menurunkan skor kejelasan. Gunakan padanan bahasa wawancara.",
    paceTeam: (low: number, high: number) => `Rentang target ${low}–${high} kata per menit diukur dari rekaman tim EchoCV.`,
    paceStandard: (low: number, high: number) => `Standar terbitan: ${low}–${high} kata per menit untuk percakapan orang dewasa 20–25 tahun.`,
    paceRange: (mean: number, low: number, high: number) =>
      `Rujukan terbitan: rata-rata ${mean} kata per menit dalam percakapan (rentang ${low}–${high}).`,
    source: "Sumber",
  },
  en: {
    question: (n: number) => `Question ${n}`,
    skipped: "Skipped",
    notAnalysed: "Not analysed",
    fastest: (seconds: number) => `Fastest stretch (${seconds} seconds):`,
    wpm: (n: number) => `${n} words per minute`,
    tooFast: "Too fast",
    fastNote: (high: number) =>
      `Here you spoke faster than ${high} words per minute. Take a breath at the end of each sentence to slow down.`,
    fastOk: "Your fastest stretch is still at a comfortable pace.",
    fastParts: {
      title: "Parts that were too fast",
      note: "Play each part to hear your pace. Take a breath at the end of each sentence to slow down.",
      wpm: (n: number) => `${n} words per minute`,
      tooFast: "Too fast",
      play: "Play",
      stop: "Stop",
      loading: "Loading…",
      gone: "This answer's recording was deleted automatically after 7 days, so these parts can no longer be played.",
      error: "The recording could not be played. Try again.",
      until: (date: string) => `The recording can be played until ${date}, then it is deleted automatically.`,
      localVideo: "This video is kept only in this browser and is deleted when you sign out.",
      soundOnly:
        "Live practice video is kept only in the browser you recorded it with, for 7 days or until you sign out. Only the sound can be played here.",
      dateLocale: "en-GB",
    } satisfies FastPartsCopy,
    wholeAnswer: "Whole answer",
    noNotes: "No delivery notes for this answer.",
    transcript: "Transcript",
    tooShort: "This answer is too short, so its content scores 0.",
    gaveUp: "This answer's content could not be scored after several attempts. The delivery scores still count.",
    good: "Going well",
    better: "Can improve",
    email: "Email report",
    again: "Practise again",
    building: "Building the report",
    buildingText: "Building the report. This can take up to a minute.",
    retry: "Try again",
    score: "Practice score",
    outOf: "out of 100",
    fillers: "Filler words per minute",
    fillerTarget: (n: string) => `target below ${n}`,
    longPauses: "Long pauses",
    longPauseUnit: "over 2 seconds",
    content: "Answer content",
    pending: "Some answer content has not been scored yet",
    rescore: "Score the answer content again",
    rescoreNote: (n: number) =>
      `This button only appears when the AI scoring was delayed or timed out, and disappears once every answer is scored. Each answer is scored at most ${n} times.`,
    uploadMode: "Upload mode: less precise",
    uploadModeText:
      "Eye contact, smile and posture scores here are less precise than in Live mode, because uploaded videos are not calibrated.",
    disclaimer: "This score is AI practice feedback, not a prediction of a job interview result.",
    focus: "What to practise next",
    strongest: (label: string, score: string) => `${label} is your strongest aspect (${score}). Keep it up. `,
    startWithOne: "Start with number one; one change per practice is enough.",
    areaScore: (score: string) => `Score ${score} out of 100`,
    pace: "Speaking pace and time markers",
    perAspect: "Score per aspect",
    summary: "Summary",
    smile: "Smile is feedback only and never counts in the practice score.",
    clothingFormal: "Your outfit looks formal",
    clothingFormalText: "Your outfit looked neat for an interview.",
    clothingCasual: "Your outfit looks casual",
    clothingCasualText: "For your next interview, a collared shirt or a blazer gives a neater impression.",
    clothingNote: "Clothing is feedback only and never counts in the practice score.",
    unclearWords: "Words that may have been hard to hear",
    unclearNote: "Quite a few words in this answer may have been hard to hear, so the clarity score went down. Say these words more slowly and fully.",
    regionalWords: "Regional language words (not supported yet)",
    regionalNote: "EchoCV does not support regional languages yet, so these words lower the clarity score. Use the interview language instead.",
    paceTeam: (low: number, high: number) => `The target band of ${low}–${high} words per minute comes from EchoCV team recordings.`,
    paceStandard: (low: number, high: number) => `Published standard: ${low}–${high} words per minute for adults aged 20–25 in conversation.`,
    paceRange: (mean: number, low: number, high: number) =>
      `Published reference: ${mean} words per minute on average in conversation (range ${low}–${high}).`,
    source: "Source",
  },
});

function Stat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1 border-t border-ink-primary pt-4">
      <p className="text-body-sm text-ink-secondary">{label}</p>
      <p className="flex items-baseline gap-2">
        <span className="text-number">{value}</span>
        <span className="text-body-sm text-ink-secondary">{unit}</span>
      </p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-border-default pt-6">
      <h2 className="text-h2">{title}</h2>
      {children}
    </section>
  );
}

function Answer({
  report,
  answer,
  sessionId,
}: {
  report: ReportView;
  answer: ReportView["answers"][number];
  sessionId: string;
}) {
  const locale = useLocale();
  const t = COPY[locale];
  const labels = LABELS[locale];
  const n = answer.answerIndex + 1;
  if (answer.status !== "analyzed" || !answer.speechMetrics) {
    return (
      <div className="flex flex-col gap-2 border-t border-border-default pt-4">
        <h3 className="text-h3">{t.question(n)}</h3>
        <p className="text-body">{answer.question}</p>
        <Badge tone="neutral" className="w-fit">
          {answer.status === "skipped" ? t.skipped : t.notAnalysed}
        </Badge>
      </div>
    );
  }

  const speech = answer.speechMetrics;
  const duration = Math.max(speech.durationMs, 1);
  const notes = feedbackFor(report, answer.answerIndex);
  const timed = notes.filter((f) => f.atMs !== undefined);
  const content = answer.scores?.content_feedback;
  const fastest = fastestWindow(speech);
  const flagged = flaggedWords(speech);
  const paceHigh = thresholds.pace[speech.language].wordsPerMinute.high;
  const stretches = fastStretches(speech, paceHigh);
  const issues = timed.map((f) => Math.min(f.atMs! / duration, 1));
  const scale = [0, 0.25, 0.5, 0.75, 1].map((x) => timecode(x * duration));

  return (
    <div className="flex flex-col gap-4 border-t border-border-default pt-4">
      <div className="flex flex-col gap-1">
        <h3 className="text-h3">{t.question(n)}</h3>
        <p className="text-body text-ink-secondary">{answer.question}</p>
      </div>
      {stretches.length > 0 ? (
        <FastParts
          sessionId={sessionId}
          answerIndex={answer.answerIndex}
          durationMs={duration}
          stretches={stretches}
          issues={issues}
          scale={scale}
          timecode={timecode}
          copy={t.fastParts}
        />
      ) : (
        <TimecodeTape issues={issues} scale={scale} />
      )}
      {fastest && stretches.length === 0 && (
        <div className="flex flex-col gap-1 border-l-2 border-border-strong pl-4">
          <p className="text-body-sm flex flex-wrap items-center gap-2">
            <span className="font-semibold">{t.fastest(Math.round((fastest.endMs - fastest.startMs) / 1000))}</span>
            <span className="font-mono text-[13px]">
              {timecode(fastest.startMs)}–{timecode(fastest.endMs)}
            </span>
            <span>{t.wpm(fastest.wordsPerMinute)}</span>
            {fastest.wordsPerMinute > paceHigh && <Badge tone="warning">{t.tooFast}</Badge>}
          </p>
          <p className="text-body-sm text-ink-secondary">
            {fastest.wordsPerMinute > paceHigh ? t.fastNote(Math.round(paceHigh)) : t.fastOk}{" "}
            &ldquo;{fastest.text}&rdquo;
          </p>
        </div>
      )}
      {notes.filter((f) => f.dimension !== "content").length > 0 ? (
        <div className="grid gap-x-10 md:grid-cols-2 xl:grid-cols-3">
          {notes
            .filter((f) => f.dimension !== "content")
            .map((f, i) => (
              <FeedbackMarker
                key={i}
                time={f.atMs === undefined ? t.wholeAnswer : timecode(f.atMs)}
                title={labels[f.dimension] ?? f.dimension}
                tip={f.message}
              />
            ))}
        </div>
      ) : (
        <p className="text-body-sm text-ink-secondary">{t.noNotes}</p>
      )}
      <div className="flex flex-col gap-3">
        <h4 className="text-label">{t.transcript}</h4>
        {transcriptLines(speech).map((line, i) => (
          <p key={i} className="flex gap-6">
            <span className="shrink-0 font-mono text-[13px] leading-[26px] text-ink-tertiary">{timecode(line.atMs)}</span>
            <span className="text-body">
              {line.parts.map((part, j) =>
                part.filler ? (
                  <mark key={j} className="bg-transparent font-semibold text-ink-warning underline">
                    {part.text}{" "}
                  </mark>
                ) : part.regional ? (
                  <span key={j} title={t.regionalWords} className="italic text-ink-tertiary line-through">
                    {part.text}{" "}
                  </span>
                ) : part.unclear ? (
                  <span key={j} title={t.unclearWords} className="underline decoration-dotted underline-offset-4">
                    {part.text}{" "}
                  </span>
                ) : (
                  <span key={j}>{part.text} </span>
                ),
              )}
            </span>
          </p>
        ))}
      </div>
      {flagged.unclear.length > 0 && (
        <div className="flex flex-col gap-1 border-l-2 border-border-strong pl-4">
          <p className="text-body-sm">
            <span className="font-semibold">{t.unclearWords}:</span>{" "}
            <span className="underline decoration-dotted underline-offset-4">{flagged.unclear.join(", ")}</span>
          </p>
          <p className="text-body-sm text-ink-secondary">{t.unclearNote}</p>
        </div>
      )}
      {flagged.regional.length > 0 && (
        <div className="flex flex-col gap-1 border-l-2 border-border-strong pl-4">
          <p className="text-body-sm">
            <span className="font-semibold">{t.regionalWords}:</span>{" "}
            <span className="italic">{flagged.regional.join(", ")}</span>
          </p>
          <p className="text-body-sm text-ink-secondary">{t.regionalNote}</p>
        </div>
      )}
      {answer.contentStatus === "not_scored" && (
        <p className="text-body-sm text-ink-secondary">
          {speech.words.length < 3
            ? t.tooShort
            : t.gaveUp}
        </p>
      )}
      {content && (
        <div className="grid gap-x-10 gap-y-4 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Badge tone="success" className="w-fit">
              {t.good}
            </Badge>
            <p className="text-body-sm text-ink-secondary">{content.strength}</p>
          </div>
          <div className="flex flex-col gap-2">
            <Badge tone="warning" className="w-fit">
              {t.better}
            </Badge>
            <p className="text-body-sm text-ink-secondary">{content.improvement}</p>
          </div>
        </div>
      )}
    </div>
  );
}

export function SessionReport({
  sessionId,
  title,
  subtitle,
  fillerTarget,
  lessPrecise,
}: {
  sessionId: string;
  title: string;
  subtitle: string;
  fillerTarget: number | null;
  lessPrecise: boolean;
}) {
  const locale = useLocale();
  const t = COPY[locale];
  const labels = LABELS[locale];
  const [result, setResult] = useState<LoadResult | null>(null);
  const [attempt, setAttempt] = useState({ rebuild: false });
  useEffect(() => {
    let live = true;
    loadReport(sessionId, attempt.rebuild, fetch, locale).then((r) => live && setResult(r));
    return () => {
      live = false;
    };
  }, [sessionId, attempt, locale]);
  const waited = useElapsed(result === null);
  const load = (rebuild: boolean) => {
    setResult(null);
    setAttempt({ rebuild });
  };

  const emailHref =
    result?.ok && typeof window !== "undefined"
      ? reportEmailHref(result.report, title, window.location.href, labels, locale)
      : null;
  const header = (
    <header className="flex flex-wrap items-start justify-between gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-h1">{title}</h1>
        <p className="text-body text-ink-secondary">{subtitle}</p>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        {emailHref && (
          <a href={emailHref} className={buttonVariants({ variant: "outline" })}>
            {t.email}
          </a>
        )}
        <Link href="/practice" className={buttonVariants()}>
          <Image src="/icons/arrow-right.svg" alt="" width={20} height={20} />
          {t.again}
        </Link>
      </div>
    </header>
  );

  if (!result) {
    return (
      <div className="flex flex-col gap-10">
        {header}
        <div className="flex max-w-xl flex-col gap-3">
          <ProgressBar label={t.building} value={estimate(waited, 25_000)} />
          <p role="status" className="text-body text-ink-secondary">
            {t.buildingText}
          </p>
        </div>
      </div>
    );
  }
  if (!result.ok) {
    return (
      <div className="flex flex-col gap-10">
        {header}
        <div role="alert" className="flex flex-col gap-4">
          <p className="text-body">{result.message}</p>
          {(result.status === null || result.status >= 500) && (
            <button type="button" onClick={() => load(attempt.rebuild)} className={buttonVariants({ variant: "outline", className: "w-fit" })}>
              {t.retry}
            </button>
          )}
        </div>
      </div>
    );
  }

  const report = result.report;
  const stats = sessionStats(report.answers);
  const content = report.dimensionScores.find((d) => d.id === "content");
  const language = report.answers.find((a) => a.speechMetrics)?.speechMetrics?.language ?? "id";
  const wpmBand = thresholds.pace[language].wordsPerMinute;
  const low = Math.round(wpmBand.low);
  const high = Math.round(wpmBand.high);
  const standard = speechSettings.paceStandard[language];
  const focus = focusAreas(report, 3, locale);
  const best = strongest(report);
  const outfit = sessionClothing(report.answers)?.label;
  const summary = reportSummary(report, labels, fillerTarget, locale);
  const heard = [...new Set(report.answers.flatMap((answer) => wordsToAvoid(answer.speechMetrics, locale).map((word) => word.key)))];

  return (
    <div className="flex flex-col gap-10">
      {header}

      <section aria-labelledby="summary" className="flex flex-col gap-3 rounded-xl border border-border-default bg-surface-card p-6">
        <h2 id="summary" className="text-label text-ink-secondary">
          {t.summary}
        </h2>
        <p className="text-h3">{summary.verdict}</p>
        {summary.points.length > 0 && (
          <ul className="text-body flex list-disc flex-col gap-1 pl-5">
            {summary.points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex flex-col gap-6">
        <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label={t.score} value={String(report.overallScore)} unit={t.outOf} />
          <Stat
            label={t.fillers}
            value={stats.fillersPerMinute === null ? "–" : decimal(stats.fillersPerMinute)}
            unit={fillerTarget === null ? "" : t.fillerTarget(decimal(fillerTarget))}
          />
          <Stat label={t.longPauses} value={String(stats.longPauses)} unit={t.longPauseUnit} />
          <Stat label={t.content} value={content ? String(content.score) : "–"} unit={t.outOf} />
        </div>
        {hasPendingContent(report) && (
          <div className="flex flex-col items-start gap-2 rounded-lg border border-border-default bg-surface-card p-4">
            <div className="flex flex-wrap items-center gap-3">
              <Badge tone="warning" className="shrink whitespace-normal">
                {t.pending}
              </Badge>
              <button type="button" onClick={() => load(true)} className={buttonVariants({ variant: "outline" })}>
                {t.rescore}
              </button>
            </div>
            <p className="text-caption text-ink-secondary">{t.rescoreNote(sessionSettings.maxContentAttempts)}</p>
          </div>
        )}
        {lessPrecise && (
          <div className="flex flex-col items-start gap-2">
            <Badge tone="warning">{t.uploadMode}</Badge>
            <p className="text-body-sm text-ink-secondary">{t.uploadModeText}</p>
          </div>
        )}
        {(outfit === "formal" || outfit === "casual") && (
          <div className="flex flex-col items-start gap-2">
            <Badge tone={outfit === "formal" ? "success" : "neutral"}>
              {outfit === "formal" ? t.clothingFormal : t.clothingCasual}
            </Badge>
            <p className="text-body-sm">{outfit === "formal" ? t.clothingFormalText : t.clothingCasualText}</p>
            <p className="text-caption text-ink-secondary">{t.clothingNote}</p>
          </div>
        )}
        <p className="text-body-sm text-ink-secondary">
          {t.disclaimer} {METHOD_COPY[locale].star}
        </p>
      </div>

      {focus.length > 0 && (
        <section className="flex flex-col gap-4 border-t border-ink-primary pt-6">
          <h2 className="text-h2">{t.focus}</h2>
          <p className="text-body text-ink-secondary">
            {best && t.strongest(labels[best.id] ?? best.id, decimal(best.score))}
            {t.startWithOne}
          </p>
          <ol className="grid gap-x-10 gap-y-6 md:grid-cols-3">
            {focus.map((area, i) => (
              <li key={area.id} className="flex flex-col gap-2 border-t border-border-default pt-4">
                <h3 className="text-h3">
                  {i + 1}. {labels[area.id] ?? area.id}
                </h3>
                <p className="text-body-sm text-ink-secondary">{t.areaScore(decimal(area.score))}</p>
                <p className="text-body-sm">{area.nextStep}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="flex flex-col gap-4 border-t border-ink-primary pt-6">
        <h2 className="text-h2">{t.pace}</h2>
        {stats.wordsPerMinute !== null && (
          <PaceMeter
            wpm={stats.wordsPerMinute}
            min={Math.min(90, stats.wordsPerMinute)}
            max={Math.max(200, stats.wordsPerMinute)}
            targetLow={low}
            targetHigh={high}
            locale={locale}
          />
        )}
        <div className="flex flex-col gap-1">
          <p className="text-body-sm text-ink-secondary">{t.paceTeam(low, high)}</p>
          <p className="text-body-sm text-ink-secondary">
            {standard.kind === "normal"
              ? t.paceStandard(Math.round(standard.lowWpm), Math.round(standard.highWpm))
              : t.paceRange(Math.round(standard.meanWpm), Math.round(standard.lowWpm), Math.round(standard.highWpm))}{" "}
            {t.source}:{" "}
            <a href={standard.url} target="_blank" rel="noreferrer" className="underline">
              {standard.source}
            </a>
          </p>
        </div>
        {report.answers.map((answer) => (
          <Answer key={answer.answerIndex} report={report} answer={answer} sessionId={sessionId} />
        ))}
        <WordsToAvoidTips locale={locale} heard={heard} />
      </section>

      <Section title={t.perAspect}>
        <dl className="grid gap-x-10 gap-y-3 sm:grid-cols-2">
          {report.dimensionScores.map((d) => (
            <div key={d.id} className="text-body-sm flex justify-between gap-4 border-b border-border-default pb-3">
              <dt className="text-ink-secondary">{labels[d.id] ?? d.id}</dt>
              <dd className="font-mono">{d.score}</dd>
            </div>
          ))}
        </dl>
        <p className="text-body-sm text-ink-secondary">{t.smile}</p>

      </Section>
    </div>
  );
}
