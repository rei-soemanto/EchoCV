"use client";

import rubric from "@echocv/shared/rubric.json";
import sessionSettings from "@echocv/shared/session.json";
import thresholds from "@echocv/shared/thresholds.json";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

import { FeedbackMarker, PaceMeter, TimecodeTape } from "@/components/report-parts";
import { Badge } from "@/components/ui/badge";
import { estimate, ProgressBar, useElapsed } from "@/components/ui/progress-bar";
import { buttonVariants } from "@/components/ui/button";
import {
  decimal,
  fastestWindow,
  feedbackFor,
  focusAreas,
  hasPendingContent,
  loadReport,
  reportEmailHref,
  sessionStats,
  strongest,
  timecode,
  transcriptLines,
  type LoadResult,
  type ReportView,
} from "@/lib/report/view";

const LABELS: Record<string, string> = {
  ...Object.fromEntries(rubric.dimensions.map((d) => [d.id, d.label.id])),
  word_choice: "Pilihan kata",
  relevance: "Relevansi",
};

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

function Answer({ report, answer }: { report: ReportView; answer: ReportView["answers"][number] }) {
  const n = answer.answerIndex + 1;
  if (answer.status !== "analyzed" || !answer.speechMetrics) {
    return (
      <div className="flex flex-col gap-2 border-t border-border-default pt-4">
        <h3 className="text-h3">Pertanyaan {n}</h3>
        <p className="text-body">{answer.question}</p>
        <Badge tone="neutral" className="w-fit">
          {answer.status === "skipped" ? "Dilewati" : "Tidak dianalisis"}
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
  const paceHigh = thresholds.pace[speech.language].wordsPerMinute.high;

  return (
    <div className="flex flex-col gap-4 border-t border-border-default pt-4">
      <div className="flex flex-col gap-1">
        <h3 className="text-h3">Pertanyaan {n}</h3>
        <p className="text-body text-ink-secondary">{answer.question}</p>
      </div>
      <TimecodeTape
        issues={timed.map((f) => Math.min(f.atMs! / duration, 1))}
        scale={[0, 0.25, 0.5, 0.75, 1].map((x) => timecode(x * duration))}
      />
      {fastest && (
        <div className="flex flex-col gap-1 border-l-2 border-border-strong pl-4">
          <p className="text-body-sm flex flex-wrap items-center gap-2">
            <span className="font-semibold">Bagian tercepat ({Math.round((fastest.endMs - fastest.startMs) / 1000)} detik):</span>
            <span className="font-mono text-[13px]">
              {timecode(fastest.startMs)}–{timecode(fastest.endMs)}
            </span>
            <span>{fastest.wordsPerMinute} kata per menit</span>
            {fastest.wordsPerMinute > paceHigh && <Badge tone="warning">Terlalu cepat</Badge>}
          </p>
          <p className="text-body-sm text-ink-secondary">
            {fastest.wordsPerMinute > paceHigh
              ? `Di bagian ini Anda bicara di atas ${Math.round(paceHigh)} kata per menit. Ambil napas di akhir kalimat agar tempo turun.`
              : "Tempo bagian tercepat ini masih dalam batas yang nyaman."}{" "}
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
                time={f.atMs === undefined ? "Sepanjang jawaban" : timecode(f.atMs)}
                title={LABELS[f.dimension] ?? f.dimension}
                tip={f.message}
              />
            ))}
        </div>
      ) : (
        <p className="text-body-sm text-ink-secondary">Tidak ada catatan penyampaian untuk jawaban ini.</p>
      )}
      <div className="flex flex-col gap-3">
        <h4 className="text-label">Transkrip</h4>
        {transcriptLines(speech).map((line, i) => (
          <p key={i} className="flex gap-6">
            <span className="shrink-0 font-mono text-[13px] leading-[26px] text-ink-tertiary">{timecode(line.atMs)}</span>
            <span className="text-body">
              {line.parts.map((part, j) =>
                part.filler ? (
                  <mark key={j} className="bg-transparent font-semibold text-ink-warning underline">
                    {part.text}{" "}
                  </mark>
                ) : (
                  <span key={j}>{part.text} </span>
                ),
              )}
            </span>
          </p>
        ))}
      </div>
      {answer.contentStatus === "not_scored" && (
        <p className="text-body-sm text-ink-secondary">
          {speech.words.length < 3
            ? "Jawaban ini terlalu singkat, jadi isi jawaban diberi skor 0."
            : "Isi jawaban ini belum bisa dinilai setelah beberapa kali percobaan. Skor penyampaian tetap dihitung."}
        </p>
      )}
      {content && (
        <div className="grid gap-x-10 gap-y-4 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Badge tone="success" className="w-fit">
              Sudah baik
            </Badge>
            <p className="text-body-sm text-ink-secondary">{content.strength}</p>
          </div>
          <div className="flex flex-col gap-2">
            <Badge tone="warning" className="w-fit">
              Bisa ditingkatkan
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
  const [result, setResult] = useState<LoadResult | null>(null);
  const [attempt, setAttempt] = useState({ rebuild: false });
  useEffect(() => {
    let live = true;
    loadReport(sessionId, attempt.rebuild).then((r) => live && setResult(r));
    return () => {
      live = false;
    };
  }, [sessionId, attempt]);
  const waited = useElapsed(result === null);
  const load = (rebuild: boolean) => {
    setResult(null);
    setAttempt({ rebuild });
  };

  const emailHref =
    result?.ok && typeof window !== "undefined"
      ? reportEmailHref(result.report, title, window.location.href, LABELS)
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
            Email laporan
          </a>
        )}
        <Link href="/practice" className={buttonVariants()}>
          <Image src="/icons/arrow-right.svg" alt="" width={20} height={20} />
          Latihan lagi
        </Link>
      </div>
    </header>
  );

  if (!result) {
    return (
      <div className="flex flex-col gap-10">
        {header}
        <div className="flex max-w-xl flex-col gap-3">
          <ProgressBar label="Menyusun laporan" value={estimate(waited, 25_000)} />
          <p role="status" className="text-body text-ink-secondary">
            Menyusun laporan. Ini bisa memakan waktu hingga satu menit.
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
              Coba lagi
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
  const focus = focusAreas(report);
  const best = strongest(report);

  return (
    <div className="flex flex-col gap-10">
      {header}

      <div className="flex flex-col gap-6">
        <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Skor latihan" value={String(report.overallScore)} unit="dari 100" />
          <Stat
            label="Kata pengisi per menit"
            value={stats.fillersPerMinute === null ? "–" : decimal(stats.fillersPerMinute)}
            unit={fillerTarget === null ? "" : `target di bawah ${decimal(fillerTarget)}`}
          />
          <Stat label="Jeda panjang" value={String(stats.longPauses)} unit="lebih dari 2 detik" />
          <Stat label="Isi jawaban" value={content ? String(content.score) : "–"} unit="dari 100" />
        </div>
        {hasPendingContent(report) && (
          <div className="flex flex-col items-start gap-2 rounded-lg border border-border-default bg-surface-card p-4">
            <div className="flex flex-wrap items-center gap-3">
              <Badge tone="warning" className="shrink whitespace-normal">
                Ada isi jawaban yang belum dinilai
              </Badge>
              <button type="button" onClick={() => load(true)} className={buttonVariants({ variant: "outline" })}>
                Nilai ulang isi jawaban
              </button>
            </div>
            <p className="text-caption text-ink-secondary">
              Tombol ini hanya muncul ketika evaluasi AI sempat tertunda atau mengalami batas waktu, dan otomatis hilang setelah seluruh jawaban selesai dinilai. Setiap jawaban dinilai paling banyak {sessionSettings.maxContentAttempts} kali.
            </p>
          </div>
        )}
        {lessPrecise && (
          <div className="flex flex-col items-start gap-2">
            <Badge tone="warning">Mode Unggah: kurang presisi</Badge>
            <p className="text-body-sm text-ink-secondary">
              Skor kontak mata, senyum dan postur di sini kurang presisi dibanding mode Live, karena video unggahan tidak
              melalui kalibrasi.
            </p>
          </div>
        )}
        <p className="text-body-sm text-ink-secondary">
          Skor ini adalah latihan berbasis AI, bukan prediksi hasil wawancara kerja.
        </p>
      </div>

      {focus.length > 0 && (
        <section className="flex flex-col gap-4 border-t border-ink-primary pt-6">
          <h2 className="text-h2">Fokus latihan berikutnya</h2>
          <p className="text-body text-ink-secondary">
            {best && `${LABELS[best.id] ?? best.id} adalah aspek terkuat Anda (${decimal(best.score)}). Pertahankan. `}
            Mulai dari nomor satu; satu perubahan per latihan sudah cukup.
          </p>
          <ol className="grid gap-x-10 gap-y-6 md:grid-cols-3">
            {focus.map((area, i) => (
              <li key={area.id} className="flex flex-col gap-2 border-t border-border-default pt-4">
                <h3 className="text-h3">
                  {i + 1}. {LABELS[area.id] ?? area.id}
                </h3>
                <p className="text-body-sm text-ink-secondary">Skor {decimal(area.score)} dari 100</p>
                <p className="text-body-sm">{area.nextStep}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="flex flex-col gap-4 border-t border-ink-primary pt-6">
        <h2 className="text-h2">Tempo bicara dan penanda waktu</h2>
        {stats.wordsPerMinute !== null && (
          <PaceMeter
            wpm={stats.wordsPerMinute}
            min={Math.min(90, stats.wordsPerMinute)}
            max={Math.max(200, stats.wordsPerMinute)}
            targetLow={low}
            targetHigh={high}
          />
        )}
        {report.answers.map((answer) => (
          <Answer key={answer.answerIndex} report={report} answer={answer} />
        ))}
      </section>

      <Section title="Skor per aspek">
        <dl className="grid gap-x-10 gap-y-3 sm:grid-cols-2">
          {report.dimensionScores.map((d) => (
            <div key={d.id} className="text-body-sm flex justify-between gap-4 border-b border-border-default pb-3">
              <dt className="text-ink-secondary">{LABELS[d.id] ?? d.id}</dt>
              <dd className="font-mono">{d.score}</dd>
            </div>
          ))}
        </dl>
        <p className="text-body-sm text-ink-secondary">Senyum hanya umpan balik dan tidak dihitung dalam skor latihan.</p>
      </Section>
    </div>
  );
}
