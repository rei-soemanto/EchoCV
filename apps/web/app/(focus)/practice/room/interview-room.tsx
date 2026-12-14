"use client";

import sessionSettings from "@echocv/shared/session.json";
import { Clock } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { useMediaCapture } from "@/hooks/use-media-capture";
import { type Beeper, createBeeper } from "@/lib/audio/beep";
import { type AnswerRecorder, startAudioRecorder, startVideoRecorder } from "@/lib/media";
import { completeUpload, type SubmitResult, submitAnswer, type UploadTicket } from "@/lib/practice/answer-upload";
import { finishSession } from "@/lib/practice/finish-session";
import { deleteLocalVideo, replaceLocalVideo } from "@/lib/practice/local-video";
import {
  formatClock,
  hintText,
  isGuideSeen,
  isTimeWarning,
  markGuideSeen,
  phaseLimitMs,
  timerCue,
} from "@/lib/practice/room";
import { useLocale } from "@/lib/i18n/client";
import { defineCopy } from "@/lib/i18n/locale";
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
  | "skipping"
  | "review"
  | "rerecord"
  | "finishing"
  | "finish_failed";

const COPY = defineCopy({
  id: {
    recordFailed: "Perekaman tidak bisa dimulai. Periksa mikrofon, lalu coba lagi.",
    finishFailed: "Sesi belum bisa diselesaikan. Periksa koneksi internet, lalu coba lagi.",
    notSaved: "Rekaman tidak tersimpan. Silakan rekam ulang jawaban Anda.",
    skipFailed: "Pertanyaan belum bisa dilewati. Periksa koneksi internet, lalu coba lagi.",
    preparingRoom: "Menyiapkan ruang wawancara…",
    calibrateFirst: "Kalibrasi dulu",
    calibrateText: (seconds: number) =>
      `Ruang wawancara memakai hasil kalibrasi ${seconds} detik untuk menilai kontak mata. Kalibrasi tidak ditemukan di tab ini.`,
    toCalibration: "Ke kalibrasi",
    devicesTitle: "Kamera atau mikrofon belum siap",
    devicesText: "Periksa izin kamera dan mikrofon di browser, lalu buka kalibrasi lagi.",
    checkDevices: "Periksa perangkat",
    prep: "Persiapan",
    recording: "Merekam",
    analysing: "Menganalisis",
    paused: "Jeda",
    micLevel: "Level suara mikrofon",
    prepLeft: "Sisa waktu persiapan",
    answerLeft: "Sisa waktu menjawab",
    timeLeft: "Sisa waktu",
    almostOut: "Hampir habis",
    warnPrep: (seconds: number) => `Perekaman mulai dalam ${seconds} detik.`,
    warnAnswer: (seconds: number) => `Sisa ${seconds} detik untuk menjawab.`,
    questionOf: (n: number, total: number) => `Pertanyaan ${n} dari ${total}`,
    beforeStart: "Sebelum mulai",
    almostDone: "Hampir selesai",
    question: (n: number) => `Pertanyaan ${n}`,
    howItWorks: "Cara kerja ruang wawancara",
    skippedTitle: "Ada jawaban yang perlu Anda selesaikan",
    backgroundSending: (n: number) => `${n} jawaban sedang dianalisis di latar belakang. Anda bisa lanjut menjawab.`,
    backgroundFailed: (questions: string) =>
      `Jawaban pertanyaan ${questions} belum terkirim. Anda bisa mengirimnya lagi di akhir sesi.`,
    waitingAnswers: (n: number) => `Menunggu ${n} jawaban selesai dianalisis…`,
    skippedItem: "Dilewati",
    failedItem: "Belum terkirim",
    leaveWarning: "Jawaban Anda masih dikirim.",
    sendFailed: "Jawaban belum terkirim. Periksa koneksi internet, lalu kirim ulang.",
    allAnswered: "Semua pertanyaan sudah dijawab.",
    reviewText:
      "Jawab pertanyaan yang dilewati atau kirim ulang jawaban yang belum terkirim, lalu selesaikan sesi. Pertanyaan tanpa jawaban tidak dinilai.",
    answerNow: "Jawab sekarang",
    guide1: (seconds: number) => `Anda punya ${seconds} detik untuk bersiap, lalu perekaman mulai sendiri. Tekan `,
    guide1b: " jika sudah siap lebih cepat.",
    guide2: (minutes: number) => `Jawab sampai ${minutes} menit sambil melihat kamera, lalu tekan `,
    guide3a: " bisa dipakai sekali per pertanyaan. ",
    guide3b: " melanjutkan tanpa jawaban; Anda bisa kembali menjawabnya sebelum sesi selesai.",
    guide4: (days: number) =>
      `Video dianalisis di perangkat ini dan tidak pernah dikirim ke server. Rekamannya disimpan hanya di browser ini selama ${days} hari agar bisa Anda putar di laporan, dan dihapus saat Anda keluar dari akun.`,
    guide5:
      "Hanya suara dan angka hasil analisis yang dikirim, di latar belakang, jadi Anda bisa langsung lanjut ke pertanyaan berikutnya.",
    prepText: "Tarik napas, lalu jawab dengan urutan: Situasi, Tugas, Aksi, Hasil. Perekaman mulai otomatis saat hitungan selesai.",
    recordText: (minutes: number) => `Jawab dengan tenang. Perekaman berhenti otomatis setelah ${minutes} menit.`,
    preparingCamera: "Menyiapkan kamera dan analisis…",
    notice: "Perhatikan",
    good: "Bagus",
    goodText: "Kontak mata dan postur Anda baik.",
    finishing: "Menyelesaikan sesi latihan…",
    analysingAnswer: "Menganalisis jawaban Anda…",
    finishingText: "Menyusun ringkasan akhir sesi dan membuka halaman laporan evaluasi. Mohon tunggu sebentar.",
    sendingText: "Audio jawaban dan metrik visual sedang dikirim ke layanan analisis AI. Jangan menutup tab browser ini.",
    skipping: "Melewati pertanyaan…",
    noFace: "Analisis wajah tidak berjalan di browser ini, jadi kontak mata tidak dinilai. Jawaban tetap dianalisis dari suara.",
    noPosture: "Analisis postur tidak berjalan di browser ini, jadi postur tidak dinilai.",
    preview: "Pratinjau kamera",
    understood: "Saya mengerti, mulai",
    startAnswer: "Mulai menjawab",
    analysingShort: "Menganalisis…",
    finishAnswer: "Selesai dan analisis",
    resend: "Coba kirim lagi",
    rerecord: "Rekam ulang",
    finish: "Selesaikan sesi",
    skip: "Lewati pertanyaan",
    restart: "Ulangi jawaban",
  },
  en: {
    recordFailed: "Recording could not start. Check your microphone, then try again.",
    finishFailed: "The session could not be finished. Check your internet connection, then try again.",
    notSaved: "The recording was not saved. Please record your answer again.",
    skipFailed: "The question could not be skipped. Check your internet connection, then try again.",
    preparingRoom: "Preparing the interview room…",
    calibrateFirst: "Calibrate first",
    calibrateText: (seconds: number) =>
      `The interview room uses your ${seconds}-second calibration to judge eye contact. No calibration was found in this tab.`,
    toCalibration: "Go to calibration",
    devicesTitle: "The camera or microphone is not ready",
    devicesText: "Check the camera and microphone permissions in your browser, then open calibration again.",
    checkDevices: "Check devices",
    prep: "Preparing",
    recording: "Recording",
    analysing: "Analysing",
    paused: "Paused",
    micLevel: "Microphone level",
    prepLeft: "Preparation time left",
    answerLeft: "Answer time left",
    timeLeft: "Time left",
    almostOut: "Almost out",
    warnPrep: (seconds: number) => `Recording starts in ${seconds} seconds.`,
    warnAnswer: (seconds: number) => `${seconds} seconds left to answer.`,
    questionOf: (n: number, total: number) => `Question ${n} of ${total}`,
    beforeStart: "Before you start",
    almostDone: "Almost done",
    question: (n: number) => `Question ${n}`,
    howItWorks: "How the interview room works",
    skippedTitle: "Some answers need your attention",
    backgroundSending: (n: number) =>
      `${n} answer${n === 1 ? " is" : "s are"} being analysed in the background. You can keep answering.`,
    backgroundFailed: (questions: string) =>
      `The answer to question ${questions} was not sent. You can send it again at the end of the session.`,
    waitingAnswers: (n: number) => `Waiting for ${n} answer${n === 1 ? "" : "s"} to finish analysing…`,
    skippedItem: "Skipped",
    failedItem: "Not sent",
    leaveWarning: "Your answers are still being sent.",
    sendFailed: "The answer was not sent. Check your internet connection, then send it again.",
    allAnswered: "All questions are answered.",
    reviewText:
      "Answer the skipped questions or resend the answers that were not sent, then finish the session. Questions without an answer are not scored.",
    answerNow: "Answer now",
    guide1: (seconds: number) => `You have ${seconds} seconds to prepare, then recording starts by itself. Press `,
    guide1b: " if you are ready sooner.",
    guide2: (minutes: number) => `Answer for up to ${minutes} minutes while looking at the camera, then press `,
    guide3a: " can be used once per question. ",
    guide3b: " moves on without an answer; you can come back to it before the session ends.",
    guide4: (days: number) =>
      `Your video is analysed on this device and never sent to the server. The recording is kept only in this browser for ${days} days so you can play it in your report, and it is deleted when you sign out.`,
    guide5:
      "Only your voice and the analysis numbers are sent, in the background, so you can move straight on to the next question.",
    prepText: "Take a breath, then answer in this order: Situation, Task, Action, Result. Recording starts when the countdown ends.",
    recordText: (minutes: number) => `Answer calmly. Recording stops by itself after ${minutes} minutes.`,
    preparingCamera: "Preparing the camera and analysis…",
    notice: "Notice",
    good: "Good",
    goodText: "Your eye contact and posture look good.",
    finishing: "Finishing the practice session…",
    analysingAnswer: "Analysing your answer…",
    finishingText: "Putting together the session summary and opening your report. Please wait a moment.",
    sendingText: "Your answer audio and visual metrics are being sent to the AI analysis service. Do not close this browser tab.",
    skipping: "Skipping the question…",
    noFace: "Face analysis does not run in this browser, so eye contact is not scored. Your answer is still analysed from your voice.",
    noPosture: "Posture analysis does not run in this browser, so posture is not scored.",
    preview: "Camera preview",
    understood: "Got it, start",
    startAnswer: "Start answering",
    analysingShort: "Analysing…",
    finishAnswer: "Finish and analyse",
    resend: "Try sending again",
    rerecord: "Record again",
    finish: "Finish the session",
    skip: "Skip question",
    restart: "Restart answer",
  },
});

type Job = {
  status: "sending" | "failed" | "done";
  audio: Blob;
  metrics: VisualMetrics | null;
  ticket?: UploadTicket;
  next?: "retry" | "rerecord";
  message?: string;
};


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
  const locale = useLocale();
  const copy = COPY[locale];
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
  const [jobs, setJobs] = useState<Record<number, Job>>({});
  const jobsRef = useRef<Record<number, Job>>({});
  const sends = useRef(new Map<number, Promise<void>>());

  const models = useRef<{ face: FaceModel | null; posture: PostureModels | null } | null>(null);
  const phaseStart = useRef(0);
  const lastRemaining = useRef<number | null>(null);
  const beeper = useRef<Beeper | null>(null);
  const take = useRef<{
    recorder: AnswerRecorder;
    videoRecorder: AnswerRecorder | null;
    answer: AnswerTracker | null;
    behaviour: BehaviourTracker | null;
    stopLoops: () => void;
    startedAt: number;
  } | null>(null);
  const skipping = useRef(false);
  const supabase = useRef<ReturnType<typeof createClient> | null>(null);

  const question = questions[index];
  const sb = () => (supabase.current ??= createClient());

  const go = useCallback((next: Phase) => {
    phaseStart.current = performance.now();
    lastRemaining.current = null;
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

  useEffect(() => {
    const sounds = createBeeper();
    beeper.current = sounds;
    return () => {
      beeper.current = null;
      sounds.close();
    };
  }, []);

  const endTake = useCallback(async (keep: boolean) => {
    const current = take.current;
    take.current = null;
    if (!current) return null;
    current.stopLoops();
    const stoppingVideo = current.videoRecorder?.stop().catch(() => null) ?? Promise.resolve(null);
    const audio = await current.recorder.stop().catch(() => null);
    if (!keep || !audio) return null;
    const durationMs = performance.now() - current.startedAt;
    const position = questions[index].position;
    const metrics = current.answer
      ? current.answer.metrics(
          position,
          Math.round(durationMs),
          current.behaviour?.events() ?? [],
          current.behaviour?.clothing() ?? null,
        )
      : null;
    void stoppingVideo.then((video) => replaceLocalVideo(sessionId, position, video));
    return { audio, metrics };
  }, [index, questions, sessionId]);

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
      setMessage(copy.recordFailed);
      return go("rerecord");
    }
    let videoRecorder: AnswerRecorder | null = null;
    try {
      videoRecorder = startVideoRecorder(stream);
    } catch {
      videoRecorder = null;
    }
    setMessage(null);
    take.current = {
      recorder,
      videoRecorder,
      answer,
      behaviour,
      stopLoops: () => stops.forEach((stop) => stop()),
      startedAt: performance.now(),
    };
    setHints([]);
    go("recording");
  }, [baseline, copy, go, stream, videoRef]);

  const finish = useCallback(async () => {
    go("finishing");
    setMessage(null);
    if (await finishSession(sessionId)) return router.push(`/report/${sessionId}`);
    setMessage(copy.finishFailed);
    go("finish_failed");
  }, [copy, go, router, sessionId]);

  const setJob = useCallback((i: number, job: Job | null) => {
    const next = { ...jobsRef.current };
    if (job) next[i] = job;
    else delete next[i];
    jobsRef.current = next;
    setJobs(next);
  }, []);

  const send = useCallback(
    (i: number, answer: { audio: Blob; metrics: VisualMetrics | null; ticket?: UploadTicket }) => {
      const base = { audio: answer.audio, metrics: answer.metrics, ticket: answer.ticket };
      setJob(i, { ...base, status: "sending" });
      const run = (
        answer.ticket
          ? completeUpload(answer.ticket, answer.metrics, fetch, locale)
          : submitAnswer(
              { sessionQuestionId: questions[i].id, audio: answer.audio, metrics: answer.metrics },
              async (ticket, audio, contentType) =>
                sb().storage.from(ticket.bucket).uploadToSignedUrl(ticket.path, ticket.token, audio, { contentType }),
              fetch,
              locale,
            )
      )
        .catch((): SubmitResult => ({ ok: false, next: "retry", ticket: answer.ticket, message: copy.sendFailed }))
        .then((result: SubmitResult) => {
        if (jobsRef.current[i]?.audio !== answer.audio) return;
        setJob(
          i,
          result.ok
            ? { ...base, status: "done" }
            : {
                ...base,
                status: "failed",
                ticket: result.next === "retry" ? (result.ticket ?? answer.ticket) : undefined,
                next: result.next,
                message: result.message,
              },
        );
      });
      sends.current.set(i, run);
      return run;
    },
    [copy, locale, questions, setJob],
  );

  const failedOthers = (except: number) =>
    Object.entries(jobsRef.current).some(([i, job]) => job.status === "failed" && Number(i) !== except);

  const wrapUp = useCallback(async () => {
    go("finishing");
    setMessage(null);
    await Promise.allSettled([...sends.current.values()]);
    if (Object.values(jobsRef.current).some((job) => job.status === "failed")) return go("review");
    await finish();
  }, [finish, go]);

  const finishAnyway = useCallback(async () => {
    go("finishing");
    setMessage(null);
    await Promise.allSettled([...sends.current.values()]);
    await finish();
  }, [finish, go]);

  const nextQuestion = useCallback(
    (outcome: "answered" | "skipped") => {
      setMessage(null);
      const nowHandled = new Set(handled).add(index);
      const nowSkipped = new Set(skipped);
      if (outcome === "skipped") {
        nowSkipped.add(index);
        setJob(index, null);
      } else nowSkipped.delete(index);
      setHandled(nowHandled);
      setSkipped(nowSkipped);
      const next = questions.findIndex((_, i) => i > index && !nowHandled.has(i));
      if (next !== -1) {
        setIndex(next);
        go("prep");
      } else if (nowSkipped.size || failedOthers(index)) {
        setIndex(questions.length);
        go("review");
      } else {
        setIndex(questions.length);
        void wrapUp();
      }
    },
    [go, handled, index, questions, setJob, skipped, wrapUp],
  );

  const revisit = useCallback(
    (i: number) => {
      setMessage(null);
      setIndex(i);
      go("prep");
    },
    [go],
  );

  const finishAnswer = useCallback(async () => {
    if (!take.current) return;
    const done = await endTake(true);
    if (!done) {
      setMessage(copy.notSaved);
      return go("rerecord");
    }
    void send(index, done);
    nextQuestion("answered");
  }, [copy, endTake, go, index, nextQuestion, send]);

  const resend = useCallback(
    (i: number) => {
      const job = jobsRef.current[i];
      if (job) void send(i, job);
    },
    [send],
  );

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
      setMessage(copy.skipFailed);
      return go(from);
    }
    void deleteLocalVideo(sessionId, question.position);
    nextQuestion("skipped");
  }, [copy, endTake, go, nextQuestion, phase, question, sessionId]);

  const restart = useCallback(async () => {
    await endTake(false);
    setRestarted((s) => new Set(s).add(index));
    startTake();
  }, [endTake, index, startTake]);

  const sendingCount = Object.values(jobs).filter((job) => job.status === "sending").length;
  const failedJobs = Object.entries(jobs)
    .filter(([, job]) => job.status === "failed")
    .map(([i]) => Number(i));
  const attention = [...new Set([...skipped, ...failedJobs])].sort((a, b) => a - b);

  useEffect(() => {
    if (!sendingCount) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [sendingCount]);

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
      const limit = phaseLimitMs(phase);
      const remaining = limit - (t - phaseStart.current);
      const cue = timerCue(phase, lastRemaining.current ?? limit, remaining);
      lastRemaining.current = remaining;
      if (cue) beeper.current?.play(cue, phase === "recording");
      if (phase === "prep" && remaining <= 0) startTake();
      if (phase === "recording") {
        const current = take.current;
        setHints(hintText(current?.answer?.hint() ?? null, current?.behaviour?.active() ?? [], locale));
        if (remaining <= 0) void finishAnswer();
      }
    }, 250);
    return () => clearInterval(timer);
  }, [finishAnswer, locale, phase, startTake]);

  useEffect(
    () => () => {
      const current = take.current;
      take.current = null;
      current?.stopLoops();
      void current?.recorder.stop().catch(() => null);
      void current?.videoRecorder?.stop().catch(() => null);
    },
    [],
  );

  if (baseline === undefined) {
    return (
      <div className="flex min-h-screen flex-1 flex-col items-center justify-center gap-3 bg-surface-primary">
        <div className="size-6 rounded-full border-2 border-surface-accent border-t-transparent animate-spin" />
        <p className="text-body text-ink-secondary">{copy.preparingRoom}</p>
      </div>
    );
  }
  if (baseline === null) {
    return (
      <Blocked
        title={copy.calibrateFirst}
        text={copy.calibrateText(sessionSettings.calibrationSeconds)}
        href={`/practice/check?session=${sessionId}`}
        cta={copy.toCalibration}
      />
    );
  }
  if (status !== "requesting" && status !== "ready") {
    return (
      <Blocked
        title={copy.devicesTitle}
        text={copy.devicesText}
        href={`/practice/check?session=${sessionId}`}
        cta={copy.checkDevices}
      />
    );
  }

  const timed = phase === "prep" || phase === "recording" ? phase : null;
  const remaining = timed ? phaseLimitMs(timed) - Math.max(0, now - phaseStartedAt) : 0;
  const clock = timed ? formatClock(remaining) : "--:--";
  const warning = timed !== null && isTimeWarning(timed, remaining);
  const total = questions.length;
  const shown = Math.min(index + 1, total);
  const busy = phase === "finishing";
  const guide = phase === "guide";
  const review = phase === "review";

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <div className="sticky top-0 z-20 grid grid-cols-[1fr_auto_1fr] items-center gap-3 bg-surface-inverse px-4 py-3 text-ink-inverse md:px-12">
        <div className="flex items-center gap-3">
          <p className="text-label flex items-center gap-2">
            {phase === "recording" && <Image src="/icons/record.svg" alt="" width={16} height={16} />}
            {phase === "prep" ? copy.prep : phase === "recording" ? copy.recording : busy ? copy.analysing : copy.paused}
          </p>
          {phase === "recording" && (
            <div className="hidden items-center gap-1 border-l border-ink-inverse/30 pl-2 sm:flex" title={copy.micLevel}>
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
        <div
          role="timer"
          aria-label={phase === "prep" ? copy.prepLeft : copy.answerLeft}
          data-warning={warning}
          className={`flex items-center gap-2 rounded-lg px-3 py-1 md:gap-3 md:px-4 ${
            warning ? "timer-pulse bg-danger-fill text-ink-inverse dark:text-ink-on-accent" : ""
          }`}
        >
          <Clock aria-hidden strokeWidth={1.75} className="size-6 shrink-0" />
          <span className="flex flex-col">
            <span className="text-timer">{clock}</span>
            <span className="text-caption">{warning ? copy.almostOut : copy.timeLeft}</span>
          </span>
        </div>
        <p className="text-body-sm text-right">{copy.questionOf(shown, total)}</p>
        <p aria-live="polite" className="sr-only">
          {warning &&
            (timed === "prep"
              ? copy.warnPrep(sessionSettings.timer.prepWarningSeconds)
              : copy.warnAnswer(sessionSettings.timer.answerWarningSeconds))}
        </p>
      </div>

      <div className="flex flex-1 flex-col-reverse gap-10 px-4 pt-10 pb-12 md:px-16 md:pt-16 lg:flex-row lg:gap-16">
        <section aria-labelledby="question" className="flex min-w-0 flex-1 flex-col gap-6">
          <p className="text-label text-ink-secondary">
            {guide ? copy.beforeStart : review ? copy.almostDone : copy.question(shown)}
          </p>
          <h1 id="question" className="text-h1">
            {guide
              ? copy.howItWorks
              : review
                ? copy.skippedTitle
                : (question?.question_text ?? copy.allAnswered)}
          </h1>
          {review ? (
            <div className="flex flex-col gap-4">
              <p className="text-body text-ink-secondary">
                {copy.reviewText}
              </p>
              <ul className="flex flex-col">
                {attention.map((i) => {
                  const job = jobs[i];
                  const failed = job?.status === "failed";
                  return (
                    <li
                      key={i}
                      className="flex flex-wrap items-center justify-between gap-4 border-b border-border-default py-3"
                    >
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="text-body">
                          <span className="text-ink-secondary">{copy.question(i + 1)}: </span>
                          {questions[i].question_text}
                        </span>
                        <span className="text-body-sm flex flex-wrap items-center gap-2 text-ink-secondary">
                          <Badge tone={failed ? "danger" : "neutral"}>{failed ? copy.failedItem : copy.skippedItem}</Badge>
                          {failed && job.message}
                        </span>
                      </span>
                      <span className="flex flex-wrap items-center gap-3">
                        {failed && job.next === "retry" && (
                          <button type="button" onClick={() => resend(i)} className={buttonVariants()}>
                            {copy.resend}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => revisit(i)}
                          className={buttonVariants({ variant: "outline" })}
                        >
                          {failed ? copy.rerecord : copy.answerNow}
                        </button>
                      </span>
                    </li>
                  );
                })}
              </ul>
              {sendingCount > 0 && (
                <p role="status" className="text-body-sm text-ink-secondary">
                  {copy.backgroundSending(sendingCount)}
                </p>
              )}
            </div>
          ) : guide ? (
            <ol className="text-body flex list-decimal flex-col gap-3 pl-6 text-ink-secondary">
              <li>
                {copy.guide1(sessionSettings.prepSeconds)}
                <strong>{copy.startAnswer}</strong>
                {copy.guide1b}
              </li>
              <li>
                {copy.guide2(sessionSettings.maxAnswerSeconds / 60)}
                <strong>{copy.finishAnswer}</strong>.
              </li>
              <li>
                <strong>{copy.restart}</strong>
                {copy.guide3a}
                <strong>{copy.skip}</strong>
                {copy.guide3b}
              </li>
              <li>{copy.guide4(sessionSettings.liveVideo.keepDays)}</li>
              <li>{copy.guide5}</li>
            </ol>
          ) : (
            <p className="text-body text-ink-secondary">
              {phase === "prep"
                ? copy.prepText
                : copy.recordText(sessionSettings.maxAnswerSeconds / 60)}
            </p>
          )}
          <div aria-live="polite" className="flex flex-col gap-3 border-t border-border-default pt-4">
            {phase === "loading" && <p className="text-body-sm text-ink-secondary">{copy.preparingCamera}</p>}
            {phase === "recording" &&
              (hints.length ? (
                hints.map((h) => (
                  <p key={h} className="text-body-sm flex items-center gap-3 text-ink-secondary">
                    <Badge tone="warning">{copy.notice}</Badge>
                    {h}
                  </p>
                ))
              ) : (
                <p className="text-body-sm flex items-center gap-3 text-ink-secondary">
                  <Badge tone="success">{copy.good}</Badge>
                  {copy.goodText}
                </p>
              ))}
            {!busy && !review && sendingCount > 0 && (
              <p role="status" className="text-body-sm flex items-center gap-3 text-ink-secondary">
                <span className="size-4 shrink-0 rounded-full border-2 border-surface-accent border-t-transparent animate-spin" />
                {copy.backgroundSending(sendingCount)}
              </p>
            )}
            {!busy && !review && failedJobs.length > 0 && (
              <p role="status" className="text-body-sm text-ink-danger">
                {copy.backgroundFailed(failedJobs.map((i) => i + 1).join(", "))}
              </p>
            )}
            {busy && (
              <div className="flex flex-col gap-3 rounded-lg border border-border-default bg-surface-card p-6 shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="size-5 shrink-0 rounded-full border-2 border-surface-accent border-t-transparent animate-spin" />
                  <p className="text-h3 font-semibold text-ink-primary">
                    {sendingCount > 0 ? copy.waitingAnswers(sendingCount) : copy.finishing}
                  </p>
                </div>
                <p className="text-body-sm text-ink-secondary">
                  {sendingCount > 0 ? copy.sendingText : copy.finishingText}
                </p>
              </div>
            )}
            {phase === "skipping" && <p className="text-body-sm text-ink-secondary">{copy.skipping}</p>}
            {message && (
              <p role="alert" className="text-body-sm text-ink-danger">
                {message}
              </p>
            )}
            {notices && (!notices.face || !notices.posture) && (
              <p role="status" className="text-body-sm text-ink-secondary">
                {!notices.face
                  ? copy.noFace
                  : copy.noPosture}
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
            aria-label={copy.preview}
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
            {copy.understood}
          </button>
        )}
        {phase === "prep" && (
          <button type="button" onClick={startTake} className={buttonVariants()}>
            <Image src="/icons/arrow-right.svg" alt="" width={20} height={20} />
            {copy.startAnswer}
          </button>
        )}
        {(phase === "recording" || busy) && (
          <button type="button" onClick={finishAnswer} disabled={busy} className={buttonVariants()}>
            <Image src="/icons/arrow-right.svg" alt="" width={20} height={20} />
            {busy ? copy.analysingShort : copy.finishAnswer}
          </button>
        )}

        {phase === "rerecord" && (
          <button type="button" onClick={startTake} className={buttonVariants()}>
            {copy.rerecord}
          </button>
        )}
        {review && (
          <button type="button" onClick={finishAnyway} className={buttonVariants()}>
            <Image src="/icons/arrow-right.svg" alt="" width={20} height={20} />
            {copy.finish}
          </button>
        )}
        {phase === "finish_failed" && (
          <button type="button" onClick={finish} className={buttonVariants()}>
            {copy.finish}
          </button>
        )}
        {(phase === "prep" || phase === "recording" || phase === "rerecord") && (

          <button type="button" onClick={skip} className={buttonVariants({ variant: "outline" })}>
            {copy.skip}
          </button>
        )}
        {phase === "recording" && !restarted.has(index) && (
          <button type="button" onClick={restart} className={buttonVariants({ variant: "link", size: "text" })}>
            {copy.restart}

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
