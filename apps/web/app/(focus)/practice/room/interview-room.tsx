"use client";

import sessionSettings from "@echocv/shared/session.json";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { useMediaCapture } from "@/hooks/use-media-capture";
import { startAudioRecorder } from "@/lib/media";
import { completeUpload, type SubmitResult, submitAnswer, type UploadTicket } from "@/lib/practice/answer-upload";
import { finishSession } from "@/lib/practice/finish-session";
import { formatClock, hintText, isGuideSeen, markGuideSeen } from "@/lib/practice/room";
import { createClient } from "@/lib/supabase/client";
import { AnswerTracker, type VisualMetrics } from "@/lib/vision/answer-tracker";
import { BehaviourTracker } from "@/lib/vision/behaviour-tracker";
import { loadBaseline } from "@/lib/vision/calibration-store";
import type { Baseline } from "@/lib/vision/eye-contact";
import type { FaceModel } from "@/lib/vision/face";
import type { FaceFeatures } from "@/lib/vision/face-features";
import { startFaceTracking } from "@/lib/vision/face-loop";
import { type PostureModels, startPostureTracking } from "@/lib/vision/pose-loop";
import { loadSessionModels } from "@/lib/vision/session-models";

type Question = { id: string; position: number; question_text: string };
type Phase =
  | "loading"
  | "guide"
  | "prep"
  | "recording"
  | "sending"
  | "skipping"
  | "review"
  | "retry"
  | "rerecord"
  | "finishing"
  | "finish_failed";

const PREP_MS = sessionSettings.prepSeconds * 1000;
const MAX_MS = sessionSettings.maxAnswerSeconds * 1000;


export function InterviewRoom({
  sessionId,
  questions,
  startAt,
  initialHandled,
  initialSkipped,
}: {
  sessionId: string;
  questions: Question[];
  startAt: number;
  initialHandled: number[];
  initialSkipped: number[];
}) {
  const router = useRouter();
  const { videoRef, stream, status, hasCamera, hasMic, level } = useMediaCapture();
  const [baseline, setBaseline] = useState<Baseline | null | undefined>(undefined);
  const [index, setIndex] = useState(startAt);
  const [phase, setPhase] = useState<Phase>("loading");
  const [now, setNow] = useState(0);
  const [phaseStartedAt, setPhaseStartedAt] = useState(0);
  const [hints, setHints] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [restarted, setRestarted] = useState<Set<number>>(new Set());
  const [handled, setHandled] = useState<Set<number>>(() => new Set(initialHandled));
  const [skipped, setSkipped] = useState<Set<number>>(() => new Set(initialSkipped));
  const [notices, setNotices] = useState<{ face: boolean; posture: boolean } | null>(null);

  const models = useRef<{ face: FaceModel | null; posture: PostureModels | null } | null>(null);
  const phaseStart = useRef(0);
  const take = useRef<{
    recorder: { stop: () => Promise<Blob> };
    answer: AnswerTracker | null;
    behaviour: BehaviourTracker | null;
    stopLoops: () => void;
    startedAt: number;
  } | null>(null);
  const pending = useRef<{ ticket?: UploadTicket; audio: Blob; metrics: VisualMetrics | null } | null>(null);
  const skipping = useRef(false);
  const supabase = useRef<ReturnType<typeof createClient> | null>(null);

  const question = questions[index];
  const sb = () => (supabase.current ??= createClient());

  const go = useCallback((next: Phase) => {
    phaseStart.current = performance.now();
    setPhaseStartedAt(phaseStart.current);
    setNow(phaseStart.current);
    setPhase(next);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage is the external system
    setBaseline(loadBaseline());
  }, []);

  useEffect(() => {
    let cancelled = false;
    void loadSessionModels().then((loaded) => {
      if (cancelled) return;
      models.current = loaded;
      setNotices({ face: loaded.face !== null, posture: loaded.posture !== null });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const endTake = useCallback(async (keep: boolean) => {
    const current = take.current;
    take.current = null;
    if (!current) return null;
    current.stopLoops();
    const audio = await current.recorder.stop().catch(() => null);
    if (!keep || !audio) return null;
    const durationMs = performance.now() - current.startedAt;
    const position = questions[index].position;
    const metrics = current.answer
      ? current.answer.metrics(position, Math.round(durationMs), current.behaviour?.events() ?? [])
      : null;
    return { audio, metrics };
  }, [index, questions]);

  const startTake = useCallback(() => {
    const video = videoRef.current;
    if (!stream || !video || take.current) return;
    const loaded = models.current;
    const answer = loaded?.face && baseline ? new AnswerTracker(baseline) : null;
    const behaviour = loaded?.posture && baseline ? new BehaviourTracker(baseline) : null;
    let latestFace: FaceFeatures | null = null;
    const stops: (() => void)[] = [];
    if (loaded?.face && answer) {
      stops.push(
        startFaceTracking(video, loaded.face, (features, timeMs) => {
          latestFace = features;
          answer.add(features, timeMs);
        }),
      );
    }
    if (loaded?.posture && behaviour) {
      stops.push(
        startPostureTracking(video, loaded.posture, (d) => behaviour.add({ ...d, face: latestFace }), () => {
        }),
      );
    }
    let recorder: ReturnType<typeof startAudioRecorder>;
    try {
      recorder = startAudioRecorder(stream);
    } catch {
      stops.forEach((stop) => stop());
      setMessage("Perekaman tidak bisa dimulai. Periksa mikrofon, lalu coba lagi.");
      return go("rerecord");
    }
    setMessage(null);
    take.current = {
      recorder,
      answer,
      behaviour,
      stopLoops: () => stops.forEach((stop) => stop()),
      startedAt: performance.now(),
    };
    setHints([]);
    go("recording");
  }, [baseline, go, stream, videoRef]);

  const finish = useCallback(async () => {
    go("finishing");
    setMessage(null);
    if (await finishSession(sessionId)) return router.push(`/report/${sessionId}`);
    setMessage("Sesi belum bisa diselesaikan. Periksa koneksi internet, lalu coba lagi.");
    go("finish_failed");
  }, [go, router, sessionId]);

  const nextQuestion = useCallback(
    (outcome: "answered" | "skipped") => {
      pending.current = null;
      setMessage(null);
      const nowHandled = new Set(handled).add(index);
      const nowSkipped = new Set(skipped);
      if (outcome === "skipped") nowSkipped.add(index);
      else nowSkipped.delete(index);
      setHandled(nowHandled);
      setSkipped(nowSkipped);
      const next = questions.findIndex((_, i) => i > index && !nowHandled.has(i));
      if (next !== -1) {
        setIndex(next);
        go("prep");
      } else if (nowSkipped.size) {
        setIndex(questions.length);
        go("review");
      } else {
        setIndex(questions.length);
        void finish();
      }
    },
    [finish, go, handled, index, questions, skipped],
  );

  const revisit = useCallback(
    (i: number) => {
      setMessage(null);
      setIndex(i);
      go("prep");
    },
    [go],
  );

  const handle = useCallback((result: SubmitResult) => {
    if (result.ok) return nextQuestion("answered");
    if (pending.current) pending.current.ticket = result.ticket;
    setMessage(result.message);
    go(result.next);
  }, [go, nextQuestion]);

  const finishAnswer = useCallback(async () => {
    if (!take.current) return;
    go("sending");
    const done = await endTake(true);
    if (!done) {
      setMessage("Rekaman tidak tersimpan. Silakan rekam ulang jawaban Anda.");
      return go("rerecord");
    }
    pending.current = { ...done };
    handle(await submitAnswer(
      { sessionQuestionId: question.id, audio: done.audio, metrics: done.metrics },
      async (ticket, audio, contentType) =>
        sb().storage.from(ticket.bucket).uploadToSignedUrl(ticket.path, ticket.token, audio, { contentType }),
    ));
  }, [endTake, go, handle, question]);

  const resend = useCallback(async () => {
    const p = pending.current;
    if (!p) return;
    go("sending");
    handle(p.ticket
      ? await completeUpload(p.ticket, p.metrics)
      : await submitAnswer(
          { sessionQuestionId: question.id, audio: p.audio, metrics: p.metrics },
          async (ticket, audio, contentType) =>
            sb().storage.from(ticket.bucket).uploadToSignedUrl(ticket.path, ticket.token, audio, { contentType }),
        ));
  }, [go, handle, question]);

  const skip = useCallback(async () => {
    if (skipping.current) return;
    skipping.current = true;
    const from = take.current ? "rerecord" : phase;
    go("skipping");
    await endTake(false);
    const { error } = await sb()
      .from("answers")
      .upsert({ session_question_id: question.id, status: "skipped" }, { onConflict: "session_question_id" });
    skipping.current = false;
    if (error) {
      setMessage("Pertanyaan belum bisa dilewati. Periksa koneksi internet, lalu coba lagi.");
      return go(from);
    }
    nextQuestion("skipped");
  }, [endTake, go, nextQuestion, phase, question]);

  const restart = useCallback(async () => {
    await endTake(false);
    setRestarted((s) => new Set(s).add(index));
    startTake();
  }, [endTake, index, startTake]);

  const ready = status === "ready" && hasCamera && hasMic && notices !== null && baseline !== undefined;
  useEffect(() => {
    if (phase !== "loading" || !ready) return;
    const first = index < questions.length ? (isGuideSeen() ? "prep" : "guide") : skipped.size ? "review" : null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- starts the timed flow once devices are ready
    if (first) go(first); else void finish();
  }, [finish, go, index, phase, questions.length, ready, skipped.size]);

  useEffect(() => {
    if (phase !== "prep" && phase !== "recording") return;
    const timer = setInterval(() => {
      const t = performance.now();
      setNow(t);
      const elapsed = t - phaseStart.current;
      if (phase === "prep" && elapsed >= PREP_MS) startTake();
      if (phase === "recording") {
        const current = take.current;
        setHints(hintText(current?.answer?.hint() ?? null, current?.behaviour?.active() ?? []));
        if (elapsed >= MAX_MS) void finishAnswer();
      }
    }, 250);
    return () => clearInterval(timer);
  }, [finishAnswer, phase, startTake]);

  useEffect(
    () => () => {
      const current = take.current;
      take.current = null;
      current?.stopLoops();
      void current?.recorder.stop().catch(() => null);
    },
    [],
  );

  if (baseline === undefined) {
    return (
      <div className="flex min-h-screen flex-1 flex-col items-center justify-center gap-3 bg-surface-primary">
        <div className="size-6 rounded-full border-2 border-surface-accent border-t-transparent animate-spin" />
        <p className="text-body text-ink-secondary">Menyiapkan ruang wawancara…</p>
      </div>
    );
  }
  if (baseline === null) {
    return (
      <Blocked
        title="Kalibrasi dulu"
        text="Ruang wawancara memakai hasil kalibrasi 5 detik untuk menilai kontak mata. Kalibrasi tidak ditemukan di tab ini."
        href={`/practice/check?session=${sessionId}`}
        cta="Ke kalibrasi"
      />
    );
  }
  if (status !== "requesting" && status !== "ready") {
    return (
      <Blocked
        title="Kamera atau mikrofon belum siap"
        text="Periksa izin kamera dan mikrofon di browser, lalu buka kalibrasi lagi."
        href={`/practice/check?session=${sessionId}`}
        cta="Periksa perangkat"
      />
    );
  }

  const elapsed = Math.max(0, now - phaseStartedAt);
  const clock =
    phase === "prep" ? formatClock(PREP_MS - elapsed) : phase === "recording" ? formatClock(elapsed) : "--:--";
  const total = questions.length;
  const shown = Math.min(index + 1, total);
  const busy = phase === "sending" || phase === "finishing";
  const guide = phase === "guide";
  const review = phase === "review";

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <div className="flex items-center justify-between gap-4 bg-surface-inverse px-4 py-4 text-ink-inverse md:px-12">
        <div className="flex items-center gap-3">
          <p className="text-label flex items-center gap-2">
            {phase === "recording" && <Image src="/icons/record.svg" alt="" width={16} height={16} />}
            {phase === "prep" ? "Persiapan" : phase === "recording" ? "Merekam" : busy ? "Menganalisis" : "Jeda"}
          </p>
          {phase === "recording" && (
            <div className="flex items-center gap-1 border-l border-ink-inverse/30 pl-2" title="Level suara mikrofon">
              {Array.from({ length: 5 }, (_, i) => {
                const lit = level > i * 0.12;
                return (
                  <span
                    key={i}
                    className={`h-3 w-1 rounded-xs transition-all duration-75 ${lit ? "bg-success-fill" : "bg-ink-inverse/30"}`}
                  />
                );
              })}
            </div>
          )}
        </div>
        <p className="font-mono text-[13px] leading-[18px]" aria-label={phase === "prep" ? "Sisa waktu persiapan" : "Lama jawaban"}>
          {clock}
        </p>
        <p className="text-body-sm">
          Pertanyaan {shown} dari {total}
        </p>
      </div>

      <div className="flex flex-1 flex-col-reverse gap-10 px-4 pt-10 pb-12 md:px-16 md:pt-16 lg:flex-row lg:gap-16">
        <section aria-labelledby="question" className="flex min-w-0 flex-1 flex-col gap-6">
          <p className="text-label text-ink-secondary">
            {guide ? "Sebelum mulai" : review ? "Hampir selesai" : `Pertanyaan ${shown}`}
          </p>
          <h1 id="question" className="text-h1">
            {guide
              ? "Cara kerja ruang wawancara"
              : review
                ? "Ada pertanyaan yang Anda lewati"
                : (question?.question_text ?? "Semua pertanyaan sudah dijawab.")}
          </h1>
          {review ? (
            <div className="flex flex-col gap-4">
              <p className="text-body text-ink-secondary">
                Jawab sekarang jika sudah siap, atau selesaikan sesi. Pertanyaan yang dilewati tidak dinilai.
              </p>
              <ul className="flex flex-col">
                {[...skipped]
                  .sort((a, b) => a - b)
                  .map((i) => (
                    <li
                      key={i}
                      className="flex flex-wrap items-center justify-between gap-4 border-b border-border-default py-3"
                    >
                      <span className="text-body min-w-0 flex-1">
                        <span className="text-ink-secondary">Pertanyaan {i + 1}: </span>
                        {questions[i].question_text}
                      </span>
                      <button
                        type="button"
                        onClick={() => revisit(i)}
                        className={buttonVariants({ variant: "outline" })}
                      >
                        Jawab sekarang
                      </button>
                    </li>
                  ))}
              </ul>
            </div>
          ) : guide ? (
            <ol className="text-body flex list-decimal flex-col gap-3 pl-6 text-ink-secondary">
              <li>
                Anda punya {sessionSettings.prepSeconds} detik untuk bersiap, lalu perekaman mulai sendiri. Tekan{" "}
                <strong>Mulai menjawab</strong> jika sudah siap lebih cepat.
              </li>
              <li>
                Jawab sampai {sessionSettings.maxAnswerSeconds / 60} menit sambil melihat kamera, lalu tekan{" "}
                <strong>Selesai dan analisis</strong>.
              </li>
              <li>
                <strong>Ulangi jawaban</strong> bisa dipakai sekali per pertanyaan. <strong>Lewati pertanyaan</strong>{" "}
                melanjutkan tanpa jawaban; Anda bisa kembali menjawabnya sebelum sesi selesai.
              </li>
              <li>Video dianalisis di perangkat ini. Hanya suara dan angka hasil analisis yang dikirim.</li>
            </ol>
          ) : (
            <p className="text-body text-ink-secondary">
              {phase === "prep"
                ? "Tarik napas, lalu jawab dengan urutan: Situasi, Tugas, Aksi, Hasil. Perekaman mulai otomatis saat hitungan selesai."
                : `Jawab dengan tenang. Perekaman berhenti otomatis setelah ${sessionSettings.maxAnswerSeconds / 60} menit.`}
            </p>
          )}
          <div aria-live="polite" className="flex flex-col gap-3 border-t border-border-default pt-4">
            {phase === "loading" && <p className="text-body-sm text-ink-secondary">Menyiapkan kamera dan analisis…</p>}
            {phase === "recording" &&
              (hints.length ? (
                hints.map((h) => (
                  <p key={h} className="text-body-sm flex items-center gap-3 text-ink-secondary">
                    <Badge tone="warning">Perhatikan</Badge>
                    {h}
                  </p>
                ))
              ) : (
                <p className="text-body-sm flex items-center gap-3 text-ink-secondary">
                  <Badge tone="success">Bagus</Badge>
                  Kontak mata dan postur Anda baik.
                </p>
              ))}
            {busy && (
              <div className="flex flex-col gap-3 rounded-lg border border-border-default bg-surface-card p-6 shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="size-5 shrink-0 rounded-full border-2 border-surface-accent border-t-transparent animate-spin" />
                  <p className="text-h3 font-semibold text-ink-primary">
                    {phase === "finishing" ? "Menyelesaikan sesi latihan…" : "Menganalisis jawaban Anda…"}
                  </p>
                </div>
                <p className="text-body-sm text-ink-secondary">
                  {phase === "finishing"
                    ? "Menyusun ringkasan akhir sesi dan membuka halaman laporan evaluasi. Mohon tunggu sebentar."
                    : "Audio jawaban dan metrik visual sedang dikirim ke layanan analisis AI. Jangan menutup tab browser ini."}
                </p>
              </div>
            )}
            {phase === "skipping" && <p className="text-body-sm text-ink-secondary">Melewati pertanyaan…</p>}
            {message && (
              <p role="alert" className="text-body-sm text-ink-danger">
                {message}
              </p>
            )}
            {notices && (!notices.face || !notices.posture) && (
              <p role="status" className="text-body-sm text-ink-secondary">
                {!notices.face
                  ? "Analisis wajah tidak berjalan di browser ini, jadi kontak mata tidak dinilai. Jawaban tetap dianalisis dari suara."
                  : "Analisis postur tidak berjalan di browser ini, jadi postur tidak dinilai."}
              </p>
            )}
          </div>
        </section>

        <div className="relative flex aspect-[7/5] w-full shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface-sidebar lg:w-[420px] lg:self-start">
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            aria-label="Pratinjau kamera"
            className="absolute inset-0 size-full -scale-x-100 object-cover"
          />
          <Image src="/face-guide.png" alt="" width={110} height={150} className="relative opacity-60" />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 border-t border-border-default px-4 py-6 md:px-12">
        {guide && (
          <button
            type="button"
            onClick={() => {
              markGuideSeen();
              go("prep");
            }}
            className={buttonVariants()}
          >
            <Image src="/icons/arrow-right.svg" alt="" width={20} height={20} />
            Saya mengerti, mulai
          </button>
        )}
        {phase === "prep" && (
          <button type="button" onClick={startTake} className={buttonVariants()}>
            <Image src="/icons/arrow-right.svg" alt="" width={20} height={20} />
            Mulai menjawab
          </button>
        )}
        {(phase === "recording" || busy) && (
          <button type="button" onClick={finishAnswer} disabled={busy} className={buttonVariants()}>
            <Image src="/icons/arrow-right.svg" alt="" width={20} height={20} />
            {busy ? "Menganalisis…" : "Selesai dan analisis"}
          </button>
        )}
        {phase === "retry" && (
          <button type="button" onClick={resend} className={buttonVariants()}>
            Coba kirim lagi
          </button>
        )}
        {phase === "rerecord" && (
          <button type="button" onClick={startTake} className={buttonVariants()}>
            Rekam ulang
          </button>
        )}
        {review && (
          <button type="button" onClick={finish} className={buttonVariants()}>
            <Image src="/icons/arrow-right.svg" alt="" width={20} height={20} />
            Selesaikan sesi
          </button>
        )}
        {phase === "finish_failed" && (
          <button type="button" onClick={finish} className={buttonVariants()}>
            Selesaikan sesi
          </button>
        )}
        {(phase === "prep" || phase === "recording" || phase === "retry" || phase === "rerecord") && (
          <button type="button" onClick={skip} className={buttonVariants({ variant: "outline" })}>
            Lewati pertanyaan
          </button>
        )}
        {phase === "recording" && !restarted.has(index) && (
          <button type="button" onClick={restart} className={buttonVariants({ variant: "link", size: "text" })}>
            Ulangi jawaban
          </button>
        )}
      </div>
    </div>
  );
}

function Blocked({ title, text, href, cta }: { title: string; text: string; href: string; cta: string }) {
  return (
    <div className="flex flex-col gap-6 px-4 pt-10 pb-16 md:px-12 md:pt-12">
      <h1 className="text-h1">{title}</h1>
      <p className="text-body max-w-2xl text-ink-secondary">{text}</p>
      <Link href={href} className={buttonVariants({ className: "w-fit" })}>
        {cta}
      </Link>
    </div>
  );
}
