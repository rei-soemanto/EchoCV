"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Badge, type BadgeTone } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { ConsentRow } from "@/components/ui/consent-row";
import { estimate, ProgressBar, useElapsed } from "@/components/ui/progress-bar";
import { MAX_VIDEO_BYTES, MAX_VIDEO_SECONDS } from "@/lib/db/uploads";
import { finishSession } from "@/lib/practice/finish-session";
import {
  durationProblem,
  failureReasonMessage,
  putFile,
  readDuration,
  sendVideo,
  uploadCheck,
  videoProblem,
  videoType,
} from "@/lib/practice/video-upload";
import { useLocale } from "@/lib/i18n/client";
import { defineCopy } from "@/lib/i18n/locale";
import { timecode } from "@/lib/report/view";
import { createClient } from "@/lib/supabase/client";

export type UploadItem = {
  id: string;
  question: string;
  state: "waiting" | "sending" | "processing" | "done" | "skipped";
  uploadId?: string;
  problem?: string;
  seconds?: number;
};

const POLL_MS = 4000;
const STUCK_MS = 4 * MAX_VIDEO_SECONDS * 1000;

const TONES: Record<UploadItem["state"], BadgeTone> = {
  waiting: "neutral",
  sending: "accent",
  processing: "accent",
  done: "success",
  skipped: "neutral",
};

const MB = MAX_VIDEO_BYTES / 1024 / 1024;
const MINUTES = MAX_VIDEO_SECONDS / 60;

const COPY = defineCopy({
  id: {
    states: { waiting: "Menunggu", sending: "Mengunggah", processing: "Dianalisis", done: "Selesai", skipped: "Dilewati" } as Record<
      UploadItem["state"],
      string
    >,
    pickFirst: "Pilih video dulu.",
    agreeFirst: "Setujui kedua pernyataan dulu untuk memulai analisis.",
    cancelled: "Unggahan dibatalkan.",
    skipFailed: "Pertanyaan belum bisa dilewati. Periksa koneksi internet, lalu coba lagi.",
    upload: "Unggah rekaman",
    analysis: "Analisis latihan",
    questionOf: (n: number, total: number) => `Pertanyaan ${n} dari ${total}`,
    guide: "Panduan rekaman video jawaban:",
    guideItems: [
      "Rekam diri Anda menjawab pertanyaan wawancara di atas secara lisan.",
      "Wajah dan bahu harus terlihat jelas menghadap kamera dengan pencahayaan cukup.",
      "Hanya unggah rekaman jawaban wawancara. Berkas yang tidak relevan atau rusak akan ditolak otomatis.",
    ],
    reading: "Membaca video…",
    drop: "Tarik berkas ke sini, atau pilih dari perangkat",
    limits: `MP4, MOV, WEBM. Maksimal ${MB} MB dan ${MINUTES} menit.`,
    change: "Ganti berkas",
    choose: "Pilih berkas",
    allow: "Izinkan analisis berkas ini",
    allowText: "Video dikirim ke server untuk dianalisis, disimpan 7 hari agar bisa diputar ulang di laporan, lalu dihapus otomatis.",
    own: "Ini suara dan wajah saya sendiri.",
    uploading: "Mengunggah…",
    resend: "Coba kirim lagi",
    start: "Mulai analisis",
    cancel: "Batalkan unggahan",
    skip: "Lewati pertanyaan",
    building: "Menyusun laporan Anda…",
    analysing: "Sedang menganalisis latihan Anda…",
    analysingText:
      "Kami menyusun transkrip, tempo bicara, kata pengisi dan bahasa tubuh. Halaman ini berpindah sendiri ke laporan saat selesai.",
    buildProgress: "Penyusunan laporan",
    analysisProgress: "Kemajuan analisis",
    uploadProgress: "Kemajuan unggahan",
    minutesLeft: (n: number, minutes: number) => `${n} video dianalisis, sekitar ${minutes} menit lagi`,
    almost: (n: number) => `${n} video dianalisis, hampir selesai`,
    doneOf: (done: number, total: number) => `${done} dari ${total} selesai`,
    preparing: "Mempersiapkan analisis…",
    finishFailed: "Sesi belum bisa diselesaikan. Periksa koneksi internet.",
    retry: "Coba lagi",
    status: "Status analisis",
    question: (n: number) => `Pertanyaan ${n}`,
    failed: "Gagal",
    uploadingPercent: (p: number) => `Mengunggah ${p}%`,
    notStarted: "Belum dimulai",
    keepOpen: "Jangan tutup halaman ini sampai unggahan selesai.",
    canClose:
      "Analisis berjalan kira-kira selama durasi video. Anda boleh menutup halaman ini, lalu membukanya lagi untuk menyelesaikan sesi.",
    pickAndAgree: "Pilih berkas dan setujui izin, lalu mulai analisis.",
    allDone: "Semua pertanyaan sudah selesai.",
    home: "Kembali ke beranda",
  },
  en: {
    states: { waiting: "Waiting", sending: "Uploading", processing: "Analysing", done: "Done", skipped: "Skipped" } as Record<
      UploadItem["state"],
      string
    >,
    pickFirst: "Choose a video first.",
    agreeFirst: "Agree to both statements first to start the analysis.",
    cancelled: "Upload cancelled.",
    skipFailed: "The question could not be skipped. Check your internet connection, then try again.",
    upload: "Upload a recording",
    analysis: "Practice analysis",
    questionOf: (n: number, total: number) => `Question ${n} of ${total}`,
    guide: "How to record your answer video:",
    guideItems: [
      "Record yourself answering the interview question above out loud.",
      "Your face and shoulders must be clearly visible, facing the camera, with enough light.",
      "Only upload interview answer recordings. Unrelated or broken files are refused automatically.",
    ],
    reading: "Reading the video…",
    drop: "Drag a file here, or choose one from your device",
    limits: `MP4, MOV, WEBM. Up to ${MB} MB and ${MINUTES} minutes.`,
    change: "Change file",
    choose: "Choose file",
    allow: "Allow analysis of this file",
    allowText: "The video is sent to the server for analysis, kept for 7 days so you can play it back in your report, then deleted automatically.",
    own: "This is my own voice and face.",
    uploading: "Uploading…",
    resend: "Try sending again",
    start: "Start analysis",
    cancel: "Cancel upload",
    skip: "Skip question",
    building: "Building your report…",
    analysing: "Analysing your practice…",
    analysingText:
      "We are building the transcript, speaking pace, filler words and body language. This page moves to your report by itself when it is done.",
    buildProgress: "Building the report",
    analysisProgress: "Analysis progress",
    uploadProgress: "Upload progress",
    minutesLeft: (n: number, minutes: number) =>
      `${n} video${n === 1 ? "" : "s"} analysing, about ${minutes} minute${minutes === 1 ? "" : "s"} left`,
    almost: (n: number) => `${n} video${n === 1 ? "" : "s"} analysing, almost done`,
    doneOf: (done: number, total: number) => `${done} of ${total} done`,
    preparing: "Preparing the analysis…",
    finishFailed: "The session could not be finished. Check your internet connection.",
    retry: "Try again",
    status: "Analysis status",
    question: (n: number) => `Question ${n}`,
    failed: "Failed",
    uploadingPercent: (p: number) => `Uploading ${p}%`,
    notStarted: "Not started",
    keepOpen: "Keep this page open until the upload finishes.",
    canClose:
      "The analysis takes about as long as the video. You can close this page and open it again later to finish the session.",
    pickAndAgree: "Choose a file and give permission, then start the analysis.",
    allDone: "All questions are done.",
    home: "Back to home",
  },
});

type Picked = { itemId: string; file: File; seconds: number; contentType: string };

export function UploadSession({ sessionId, initial }: { sessionId: string; initial: UploadItem[] }) {
  const router = useRouter();
  const locale = useLocale();
  const t = COPY[locale];
  const [items, setItems] = useState(initial);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [reading, setReading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const [allowed, setAllowed] = useState(false);
  const [own, setOwn] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [skipping, setSkipping] = useState(false);
  const [finish, setFinish] = useState({ failed: false, attempt: 0 });
  const sending = useRef<AbortController | null>(null);
  const pick = useRef(0);

  const current =
    items.find((item) => item.state === "sending") ??
    items.find((item) => item.state === "waiting" && item.id === picked?.itemId) ??
    items.find((item) => item.state === "waiting") ??
    null;
  const processing = items.filter((item) => item.state === "processing");
  const processingIds = processing.map((item) => item.uploadId).join(",");
  const settled = items.every((item) => item.state === "done" || item.state === "skipped");

  const change = (id: string, changes: Partial<UploadItem>) =>
    setItems((all) => all.map((item) => (item.id === id ? { ...item, ...changes } : item)));

  useEffect(() => {
    if (!processingIds) return;
    let started: number | null = null;
    let live = true;
    let asking = false;
    const timer = setInterval(async () => {
      if (asking) return;
      asking = true;
      started ??= Date.now();
      for (const uploadId of processingIds.split(",")) {
        const check = await uploadCheck(uploadId);
        if (!live) return;
        const problem =
          check?.status === "failed"
            ? failureReasonMessage(check.failureReason, locale)
            : Date.now() - started > STUCK_MS
              ? failureReasonMessage("timeout", locale)
              : null;
        const changes: Partial<UploadItem> | null =
          check?.status === "done"
            ? { state: "done", problem: undefined }
            : problem
              ? { state: "waiting", uploadId: undefined, problem }
              : null;
        if (changes) setItems((all) => all.map((item) => (item.uploadId === uploadId ? { ...item, ...changes } : item)));
      }
      asking = false;
    }, POLL_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [processingIds, locale]);

  useEffect(() => {
    if (!settled) return;
    let live = true;
    finishSession(sessionId).then((ok) => {
      if (!live) return;
      if (ok) router.push(`/report/${sessionId}`);
      else setFinish((f) => ({ ...f, failed: true }));
    });
    return () => {
      live = false;
    };
  }, [settled, sessionId, router, finish.attempt]);

  const uploading = current?.state === "sending";
  useEffect(() => {
    if (!uploading) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [uploading]);
  useEffect(() => () => sending.current?.abort(), []);

  async function choose(file: File | undefined) {
    if (!file || !current) return;
    const mine = ++pick.current;
    setPicked(null);
    change(current.id, { uploadId: undefined, problem: undefined });
    const problem = videoProblem(file, locale);
    setMessage(problem);
    if (problem) return;
    setReading(true);
    const seconds = await readDuration(file);
    if (mine !== pick.current) return;
    setReading(false);
    const tooLong = durationProblem(seconds, locale);
    setMessage(tooLong);
    if (!tooLong) setPicked({ itemId: current.id, file, seconds: seconds!, contentType: videoType(file)! });
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!current || uploading) return;
    if (picked?.itemId !== current.id) return setMessage(t.pickFirst);
    if (!allowed || !own) return setMessage(t.agreeFirst);
    setMessage(null);
    setProgress(0);
    change(current.id, { state: "sending", problem: undefined });
    const controller = new AbortController();
    sending.current = controller;
    const { file, seconds, contentType } = picked;
    const result = await sendVideo(
      { sessionQuestionId: current.id, contentType, sizeBytes: file.size, seconds, uploadId: current.uploadId },
      (url) => putFile(url, file, contentType, setProgress, controller.signal),
      fetch,
      locale,
    );
    sending.current = null;
    if (result.ok) {
      change(current.id, { state: "processing", uploadId: result.uploadId, seconds });
      setPicked(null);
      setAllowed(false);
      setOwn(false);
      return;
    }
    change(current.id, { state: "waiting", uploadId: result.uploadId });
    setMessage(controller.signal.aborted ? t.cancelled : result.message);
  }

  async function skip() {
    if (!current) return;
    setSkipping(true);
    const { error } = await createClient()
      .from("answers")
      .upsert({ session_question_id: current.id, status: "skipped" }, { onConflict: "session_question_id" });
    setSkipping(false);
    if (error) return setMessage(t.skipFailed);
    pick.current++;
    setReading(false);
    setPicked(null);
    setMessage(null);
    change(current.id, { state: "skipped", problem: undefined });
  }

  const percent = Math.round(progress * 100);
  const doneCount = items.filter((item) => item.state === "done" || item.state === "skipped").length;
  const elapsed = useElapsed(processing.length > 0);
  const expectedMs = Math.max(...processing.map((item) => ((item.seconds ?? 120) + 30) * 1000), 1);
  const analysed = processing.length ? estimate(elapsed, expectedMs) : 0;
  const overall = (doneCount + processing.length * analysed) / items.length;
  const minutesLeft = Math.max(1, Math.ceil((expectedMs - elapsed) / 60_000));

  return (
    <div className="flex flex-col gap-10">
      <h1 className="text-h1">{current ? t.upload : t.analysis}</h1>
      <div className="flex flex-col gap-16 lg:flex-row">
        {current ? (
          <form onSubmit={send} className="flex min-w-0 flex-1 flex-col gap-6">
            <div className="flex flex-col gap-2">
              <p className="text-label text-ink-secondary">
                {t.questionOf(items.indexOf(current) + 1, items.length)}
              </p>
              <h2 className="text-h2">{current.question}</h2>
            </div>
            <div className="rounded-lg border border-border-default bg-surface-card p-4 text-body-sm text-ink-secondary">
              <p className="mb-1 font-semibold text-ink-primary">{t.guide}</p>
              <ul className="list-disc space-y-1 pl-5">
                {t.guideItems.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
            <div
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                if (!uploading) choose(event.dataTransfer.files[0]);
              }}
              className={`flex flex-col items-center gap-3 border border-dashed border-border-strong px-4 py-12 text-center md:px-8 md:py-16 ${dragging ? "bg-surface-accent-subtle" : ""}`}
            >
              <Image src="/icons/upload.svg" alt="" width={32} height={32} />
              <p className="text-h3 break-words">
                {picked ? picked.file.name : reading ? t.reading : t.drop}
              </p>
              <p className="text-body-sm text-ink-secondary">
                {picked
                  ? `${Math.max(1, Math.round(picked.file.size / 1024 / 1024))} MB, ${timecode(picked.seconds * 1000)}`
                  : t.limits}
              </p>
              <label
                className={buttonVariants({
                  variant: "outline",
                  className: `focus-within:ring-3 focus-within:ring-ring/50 ${uploading ? "pointer-events-none opacity-50" : "cursor-pointer"}`,
                })}
              >
                {picked ? t.change : t.choose}
                <input
                  type="file"
                  accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
                  disabled={uploading}
                  onChange={(event) => {
                    choose(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                  className="sr-only"
                />
              </label>
            </div>
            <ConsentRow
              title={t.allow}
              description={t.allowText}
              checked={allowed}
              onChange={setAllowed}
            />
            <label className="text-body-sm flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={own}
                onChange={(event) => setOwn(event.target.checked)}
                className="size-[22px] accent-surface-accent"
              />
              {t.own}
            </label>
            {(message || current.problem) && (
              <p role="alert" className="text-body-sm text-ink-danger">
                {message ?? current.problem}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-4">
              <button type="submit" disabled={uploading || reading || skipping} className={buttonVariants()}>
                <Image src="/icons/arrow-right.svg" alt="" width={20} height={20} />
                {uploading ? t.uploading : current.uploadId ? t.resend : t.start}
              </button>
              {uploading ? (
                <button
                  type="button"
                  onClick={() => sending.current?.abort()}
                  className={buttonVariants({ variant: "link", size: "text" })}
                >
                  {t.cancel}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={skipping}
                  onClick={skip}
                  className={buttonVariants({ variant: "link", size: "text" })}
                >
                  {t.skip}
                </button>
              )}
            </div>
          </form>
        ) : (
          <div className="flex min-w-0 flex-1 flex-col items-center justify-center gap-6 rounded-xl border border-border-default bg-surface-card p-8 text-center md:p-12">
            <div className="size-12 rounded-full border-4 border-surface-accent border-t-transparent animate-spin" />
            <div className="flex max-w-lg flex-col gap-2">
              <h2 className="text-h2">{settled ? t.building : t.analysing}</h2>
              <p className="text-body text-ink-secondary">{t.analysingText}</p>
            </div>
            <div className="flex w-full max-w-md flex-col gap-2">
              <ProgressBar
                label={settled ? t.buildProgress : t.analysisProgress}
                value={overall}
              />
              <p role="status" className="text-body-sm text-ink-secondary">
                {processing.length
                  ? elapsed < expectedMs
                    ? t.minutesLeft(processing.length, minutesLeft)
                    : t.almost(processing.length)
                  : doneCount
                    ? t.doneOf(doneCount, items.length)
                    : t.preparing}
              </p>
            </div>
            {finish.failed && (
              <div role="alert" className="flex flex-col items-center gap-4">
                <p className="text-body-sm text-ink-danger">{t.finishFailed}</p>
                <button
                  type="button"
                  onClick={() => setFinish((f) => ({ failed: false, attempt: f.attempt + 1 }))}
                  className={buttonVariants({ variant: "outline", className: "w-fit" })}
                >
                  {t.retry}
                </button>
              </div>
            )}
          </div>
        )}

        <aside className="flex flex-col gap-4 self-start border-t border-ink-primary pt-4 max-lg:w-full lg:w-[380px] lg:shrink-0">
          <h2 className="text-h2">{t.status}</h2>
          <ol className="flex flex-col">
            {items.map((item, i) => (
              <li key={item.id} className="text-body flex items-center justify-between gap-4 border-b border-border-default py-3">
                {t.question(i + 1)}
                <Badge tone={item.problem ? "danger" : TONES[item.state]}>
                  {item.problem ? t.failed : t.states[item.state]}
                </Badge>
              </li>
            ))}
          </ol>
          <div className="flex flex-col gap-2">
            <ProgressBar
              label={uploading ? t.uploadProgress : t.analysisProgress}
              value={uploading ? progress : overall}
            />
            <p role="status" className="text-body-sm text-ink-secondary">
              {uploading
                ? t.uploadingPercent(Math.floor(percent / 10) * 10)
                : processing.length
                  ? elapsed < expectedMs
                    ? t.minutesLeft(processing.length, minutesLeft)
                    : t.almost(processing.length)
                  : doneCount
                    ? t.doneOf(doneCount, items.length)
                    : t.notStarted}
            </p>
          </div>
          <p className="text-body-sm text-ink-secondary">
            {uploading
              ? t.keepOpen
              : processing.length
                ? t.canClose
                : current
                  ? t.pickAndAgree
                  : t.allDone}
          </p>
          {processing.length > 0 && (
            <Link href="/dashboard" className={buttonVariants({ variant: "link", size: "text", className: "w-fit" })}>
              {t.home}

            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}
