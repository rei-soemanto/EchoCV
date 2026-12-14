"use client";

import sessionSettings from "@echocv/shared/session.json";
import Image from "next/image";
import Link from "next/link";

import { Badge, type BadgeTone } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { useCalibration } from "@/hooks/use-calibration";
import { useClothingCheck } from "@/hooks/use-clothing-check";
import { useMediaCapture } from "@/hooks/use-media-capture";
import { useLocale } from "@/lib/i18n/client";
import { defineCopy } from "@/lib/i18n/locale";
import { captureErrorText } from "@/lib/media";

const BARS = 24;

const COPY = defineCopy({
  id: {
    waitingPermission: "Menunggu izin",
    ready: "Siap",
    unavailable: "Tidak tersedia",
    lookAtLens: "Tatap lensa kamera",
    noFace: "Wajah belum terlihat",
    allow: "Izinkan akses kamera dan mikrofon di browser",
    position: "Posisikan wajah di dalam bingkai",
    preview: "Pratinjau kamera",
    lookDirect: (seconds: number) => `Tatap langsung lensa kamera (${seconds} detik)`,
    oval: "Posisikan wajah Anda tepat di dalam garis panduan oval",
    title: "Periksa perangkat Anda",
    local: "Semua pemeriksaan ini hanya berlangsung di perangkat Anda.",
    notReady: "Kamera atau mikrofon belum siap",
    retry: "Coba lagi",
    camera: "Kamera",
    mic: "Mikrofon",
    lighting: "Pencahayaan",
    bright: "Cukup terang",
    dark: "Kurang terang",
    unchecked: "Belum diperiksa",
    internet: "Koneksi internet",
    online: "Terhubung",
    offline: "Terputus",
    micTest: "Tes suara: ucapkan satu kalimat",
    darkTitle: "Ruangan agak gelap",
    darkText: "Hadapkan wajah ke sumber cahaya agar analisis lebih akurat.",
    recheck: "Periksa ulang pencahayaan",
    calibration: (seconds: number) => `Kalibrasi: tatap lensa kamera selama ${seconds} detik`,
    done: "Selesai",
    calibrationText:
      "EchoCV mengukur posisi kepala dan arah pandang Anda saat menatap kamera, supaya kontak mata dinilai sesuai cara duduk Anda sendiri.",
    calibrationProgress: "Kemajuan kalibrasi",
    keepLooking: (seconds: number) => `Tetap tatap lensa, ${seconds} detik lagi`,
    preparingFace: "Menyiapkan analisis wajah…",
    faceMissingTitle: "Wajah tidak terlihat cukup lama",
    faceMissingText: "Pastikan seluruh wajah ada di dalam bingkai dan cukup terang, lalu ulangi kalibrasi.",
    unsupportedTitle: "Analisis wajah tidak bisa berjalan di browser ini",
    unsupportedText: "Gunakan Chrome atau Edge versi terbaru, atau latihan dengan mengunggah rekaman.",
    useUpload: "Pakai mode Unggah",
    cpu: "Analisis berjalan di CPU karena akselerasi grafis tidak tersedia. Hasilnya sama, hanya sedikit lebih lambat.",
    startCalibration: "Mulai kalibrasi",
    redoCalibration: "Ulangi kalibrasi",
    liveNote: "Mode Live: video Anda dianalisis di perangkat dan tidak dikirim ke server. Rekamannya hanya disimpan di browser Anda selama 7 hari.",
    startInterview: "Mulai wawancara",
    back: "Kembali",
    clothingChecking: "Memeriksa pakaian…",
    clothingFormal: "Pakaian terlihat formal",
    clothingFormalText: "Pakaian Anda sudah terlihat rapi untuk wawancara.",
    clothingCasual: "Pakaian terlihat kasual",
    clothingCasualText: "Untuk wawancara, kemeja berkerah atau blazer memberi kesan lebih rapi.",
    clothingNote: "Ini hanya saran dan tidak dihitung dalam skor latihan.",
    clothingRecheck: "Periksa ulang pakaian",
    soundCheck: "Tes suara",
    soundPassed: "Lulus",
    soundPending: "Belum lulus",
    soundPassedText: "Suara Anda terdengar jelas.",
    soundListening: "Ucapkan satu kalimat dengan suara biasa sampai tes ini lulus.",
    soundRequired: "Selesaikan tes suara dulu agar jawaban Anda terekam jelas.",
    noisyTitle: "Ruangan cukup bising",
    noisyText: "Pindah ke tempat yang lebih tenang atau tutup pintu dan jendela, agar setiap kata terdengar jelas.",
    busyTitle: "Latar belakang terlihat ramai",
    busyText: "Dinding polos di belakang Anda paling baik untuk wawancara. Ini hanya saran dan tidak dihitung dalam skor.",
    glareTitle: "Kacamata memantulkan cahaya",
    glareText:
      "Miringkan layar atau kepala sedikit, atau geser lampu ke samping, lalu ulangi kalibrasi agar arah pandang terbaca dengan baik.",
  },
  en: {
    waitingPermission: "Waiting for permission",
    ready: "Ready",
    unavailable: "Not available",
    lookAtLens: "Look at the camera lens",
    noFace: "Your face is not visible yet",
    allow: "Allow camera and microphone access in your browser",
    position: "Place your face inside the frame",
    preview: "Camera preview",
    lookDirect: (seconds: number) => `Look straight at the camera lens (${seconds} s)`,
    oval: "Place your face right inside the oval guide",
    title: "Check your devices",
    local: "All of these checks happen only on your device.",
    notReady: "The camera or microphone is not ready",
    retry: "Try again",
    camera: "Camera",
    mic: "Microphone",
    lighting: "Lighting",
    bright: "Bright enough",
    dark: "Too dark",
    unchecked: "Not checked yet",
    internet: "Internet connection",
    online: "Connected",
    offline: "Disconnected",
    micTest: "Sound check: say one sentence",
    darkTitle: "The room is a little dark",
    darkText: "Face a light source so the analysis is more accurate.",
    recheck: "Check the lighting again",
    calibration: (seconds: number) => `Calibration: look at the camera lens for ${seconds} seconds`,
    done: "Done",
    calibrationText:
      "EchoCV measures your head position and gaze while you look at the camera, so eye contact is judged against the way you sit.",
    calibrationProgress: "Calibration progress",
    keepLooking: (seconds: number) => `Keep looking at the lens, ${seconds} seconds left`,
    preparingFace: "Preparing the face analysis…",
    faceMissingTitle: "Your face was not visible long enough",
    faceMissingText: "Make sure your whole face is inside the frame and well lit, then calibrate again.",
    unsupportedTitle: "Face analysis cannot run in this browser",
    unsupportedText: "Use the latest Chrome or Edge, or practise by uploading a recording.",
    useUpload: "Use Upload mode",
    cpu: "The analysis runs on the CPU because graphics acceleration is not available. The results are the same, only a little slower.",
    startCalibration: "Start calibration",
    redoCalibration: "Calibrate again",
    liveNote: "Live mode: your video is analysed on your device and never sent to the server. The recording is kept only in your browser for 7 days.",
    startInterview: "Start the interview",
    back: "Back",
    clothingChecking: "Checking your clothing…",
    clothingFormal: "Your outfit looks formal",
    clothingFormalText: "Your outfit already looks neat for an interview.",
    clothingCasual: "Your outfit looks casual",
    clothingCasualText: "For an interview, a collared shirt or a blazer gives a neater impression.",
    clothingNote: "This is only a tip and never counts in the practice score.",
    clothingRecheck: "Check my clothing again",
    soundCheck: "Sound check",
    soundPassed: "Passed",
    soundPending: "Not passed yet",
    soundPassedText: "Your voice comes through clearly.",
    soundListening: "Say one sentence at your normal volume until this check passes.",
    soundRequired: "Finish the sound check first so your answers are recorded clearly.",
    noisyTitle: "The room is a little noisy",
    noisyText: "Move somewhere quieter or close the doors and windows, so every word is heard clearly.",
    busyTitle: "The background looks busy",
    busyText: "A plain wall behind you works best for an interview. This is only a tip and never counts in your score.",
    glareTitle: "Your glasses reflect the light",
    glareText:
      "Tilt the screen or your head a little, or move the light to one side, then calibrate again so your gaze is read well.",
  },
});

function Check({
  icon,
  label,
  tone,
  status,
}: {
  icon: string;
  label: string;
  tone: BadgeTone;
  status: string;
}) {
  return (
    <li className="flex items-center justify-between gap-4 border-b border-border-default py-3">
      <span className="text-body flex items-center gap-3">
        <Image src={`/icons/${icon}.svg`} alt="" width={20} height={20} />
        {label}
      </span>
      <Badge tone={tone}>{status}</Badge>
    </li>
  );
}

function Notice({
  role,
  title,
  children,
}: {
  role: "status" | "alert";
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div role={role} className="flex gap-3 border-y border-border-default py-4">
      <Image src="/icons/alert-warning.svg" alt="" width={20} height={20} className="size-5 shrink-0" />
      <div className="flex flex-col items-start text-[15px] leading-[23px]">
        <span className="font-semibold">{title}</span>
        {children}
      </div>
    </div>
  );
}

export function DeviceCheck({ sessionId }: { sessionId?: string }) {
  const locale = useLocale();
  const t = COPY[locale];
  const { videoRef, status, hasCamera, hasMic, level, sound, lighting, online, retry, checkLighting } =
    useMediaCapture();
  const waiting = status === "requesting";
  const failed = !waiting && status !== "ready";
  const device = (ok: boolean): [BadgeTone, string] =>
    waiting ? ["neutral", t.waitingPermission] : ok ? ["success", t.ready] : ["danger", t.unavailable];
  const [camTone, camText] = device(hasCamera);
  const [micTone, micText] = device(hasMic);
  const lit = Math.round(level * BARS);
  const calibration = useCalibration(videoRef);
  const running = calibration.phase === "running";
  const calibrated = calibration.phase === "done";
  const clothing = useClothingCheck(videoRef, calibrated);
  const environment = calibrated ? calibration.environment : null;
  const canStart = hasCamera && hasMic && calibrated && sound.passed;
  const outfit = clothing.result?.label === "formal" || clothing.result?.label === "casual" ? clothing.result.label : null;

  return (
    <div className="flex flex-col gap-12 px-4 pt-8 pb-16 md:px-12 md:pt-12 lg:flex-row lg:gap-16">
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex min-h-[60px] items-end justify-between gap-4" aria-hidden="true">
          {running ? (
            <>
              <p className="text-body">{calibration.faceVisible ? t.lookAtLens : t.noFace}</p>
              <p className="font-display text-[56px] leading-[60px]">{calibration.secondsLeft}</p>
            </>
          ) : (
            <p className="text-body text-ink-secondary">{waiting ? t.allow : t.position}</p>
          )}
        </div>
        <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-surface-sidebar lg:aspect-auto lg:h-[480px]">
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            aria-label={t.preview}
            className={`absolute inset-0 size-full -scale-x-100 object-cover ${hasCamera ? "" : "hidden"}`}
          />
          <Image
            src="/face-guide.png"
            alt=""
            width={180}
            height={240}
            className="absolute top-1/2 left-1/2 h-auto w-32 -translate-x-1/2 -translate-y-1/2 opacity-70 sm:w-[180px]"
            priority
          />
          {running && (
            <div className="absolute inset-x-0 bottom-6 mx-auto flex w-fit items-center gap-2 rounded-full bg-surface-inverse/85 px-4 py-2 text-ink-inverse backdrop-blur-xs">
              <span className="size-2 rounded-full bg-warning-fill animate-pulse" />
              <span className="text-body-sm font-medium">{t.lookDirect(calibration.secondsLeft)}</span>
            </div>
          )}
          {!running && hasCamera && !calibrated && (
            <div className="absolute inset-x-0 bottom-6 mx-auto flex w-fit items-center gap-2 rounded-full bg-surface-inverse/70 px-4 py-2 text-ink-inverse backdrop-blur-xs">
              <span className="text-caption">{t.oval}</span>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-6 lg:w-[400px] lg:shrink-0">
        <h1 className="text-h1">{t.title}</h1>
        <p className="text-body text-ink-secondary">{t.local}</p>

        {failed && (
          <div role="alert" className="flex flex-col items-start gap-2 border-y border-border-default py-4">
            <p className="text-[15px] leading-[23px] font-semibold text-ink-danger">{t.notReady}</p>
            <p className="text-[15px] leading-[23px]">{captureErrorText(status, locale)}</p>
            <button type="button" onClick={retry} className={buttonVariants({ variant: "link", size: "text" })}>
              {t.retry}
            </button>
          </div>
        )}

        <ul>
          <Check icon="camera" label={t.camera} tone={camTone} status={camText} />
          <Check icon="mic" label={t.mic} tone={micTone} status={micText} />
          <Check
            icon="mic"
            label={t.soundCheck}
            tone={sound.passed ? "success" : "neutral"}
            status={sound.passed ? t.soundPassed : t.soundPending}
          />
          <Check
            icon="eye"
            label={t.lighting}
            tone={lighting === "ok" ? "success" : lighting === "dark" ? "warning" : "neutral"}
            status={lighting === "ok" ? t.bright : lighting === "dark" ? t.dark : t.unchecked}
          />
          <Check
            icon="check"
            label={t.internet}
            tone={online ? "success" : "danger"}
            status={online ? t.online : t.offline}
          />
        </ul>

        <div className="flex flex-col gap-2">
          <p id="mic-test" className="text-label">
            {t.micTest}
          </p>
          <div
            role="meter"
            aria-labelledby="mic-test"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(level * 100)}
            className="flex gap-1"
          >
            {Array.from({ length: BARS }, (_, i) => (
              <span key={i} className={`h-5 w-2 ${i < lit ? "bg-success-fill" : "bg-border-strong"}`} />
            ))}
          </div>
          {hasMic && (
            <p role="status" className="text-body-sm text-ink-secondary">
              {sound.passed ? t.soundPassedText : t.soundListening}
            </p>
          )}
        </div>

        {sound.loud && (
          <Notice role="status" title={t.noisyTitle}>
            {t.noisyText}
          </Notice>
        )}

        {lighting === "dark" && (
          <Notice role="status" title={t.darkTitle}>
            {t.darkText}
          </Notice>
        )}
        {hasCamera && (
          <button
            type="button"
            onClick={checkLighting}
            className={buttonVariants({ variant: "link", size: "text", className: "w-fit" })}
          >
            {t.recheck}
          </button>
        )}

        <section aria-labelledby="calibration-title" className="flex flex-col items-start gap-3">
          <div className="flex w-full items-center justify-between gap-4">
            <h2 id="calibration-title" className="text-label">
              {t.calibration(sessionSettings.calibrationSeconds)}
            </h2>
            {calibrated && <Badge tone="success">{t.done}</Badge>}
          </div>
          <p className="text-body-sm text-ink-secondary">{t.calibrationText}</p>
          {(running || calibration.phase === "loading") && (
            <div className="flex w-full flex-col gap-2" aria-live="polite">
              <div
                role="progressbar"
                aria-label={t.calibrationProgress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(calibration.progress * 100)}
                className="h-2 w-full bg-surface-sunken"
              >
                <div className="h-full bg-surface-accent" style={{ width: `${calibration.progress * 100}%` }} />
              </div>
              <p className="text-body-sm text-ink-secondary">
                {running ? t.keepLooking(calibration.secondsLeft) : t.preparingFace}
              </p>
            </div>
          )}
          {environment?.glare && (
            <Notice role="status" title={t.glareTitle}>
              {t.glareText}
            </Notice>
          )}
          {environment?.busyBackground && (
            <Notice role="status" title={t.busyTitle}>
              {t.busyText}
            </Notice>
          )}
          {calibration.phase === "failed" && (
            <Notice role="alert" title={t.faceMissingTitle}>
              {t.faceMissingText}
            </Notice>
          )}
          {calibration.phase === "unsupported" && (
            <Notice role="alert" title={t.unsupportedTitle}>
              {t.unsupportedText}
              <Link href="/upload" className={buttonVariants({ variant: "link", size: "text" })}>
                {t.useUpload}
              </Link>
            </Notice>
          )}
          {calibration.delegate === "CPU" && (
            <p role="status" className="text-body-sm text-ink-secondary">
              {t.cpu}
            </p>
          )}
          {!running && calibration.phase !== "loading" && (
            <button
              type="button"
              disabled={!hasCamera}
              onClick={calibration.start}
              className={buttonVariants({ variant: "outline" })}
            >
              {calibration.phase === "idle" ? t.startCalibration : t.redoCalibration}
            </button>
          )}
        </section>

        {calibrated && clothing.phase === "checking" && (
          <p role="status" className="text-body-sm text-ink-secondary">
            {t.clothingChecking}
          </p>
        )}
        {calibrated && clothing.phase === "done" && outfit && (
          <div role="status" className="flex flex-col items-start gap-2 border-y border-border-default py-4">
            <Badge tone={outfit === "formal" ? "success" : "neutral"}>
              {outfit === "formal" ? t.clothingFormal : t.clothingCasual}
            </Badge>
            <p className="text-body-sm">{outfit === "formal" ? t.clothingFormalText : t.clothingCasualText}</p>
            <p className="text-caption text-ink-secondary">{t.clothingNote}</p>
            <button
              type="button"
              onClick={() => void clothing.check()}
              className={buttonVariants({ variant: "link", size: "text" })}
            >
              {t.clothingRecheck}
            </button>
          </div>
        )}

        <p className="text-body-sm text-ink-secondary">{t.liveNote}</p>
        {hasMic && calibrated && !sound.passed && (
          <p role="status" className="text-body-sm text-ink-secondary">
            {t.soundRequired}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-4">
          {canStart ? (
            <Link
              href={sessionId ? `/practice/room?session=${sessionId}` : "/practice"}
              className={buttonVariants()}
            >
              <Image src="/icons/arrow-right.svg" alt="" width={20} height={20} />
              {t.startInterview}
            </Link>
          ) : (
            <button type="button" disabled className={buttonVariants()}>
              <Image src="/icons/arrow-right.svg" alt="" width={20} height={20} />
              {t.startInterview}
            </button>
          )}
          <Link href="/practice" className={buttonVariants({ variant: "link", size: "text" })}>
            {t.back}
          </Link>
        </div>
      </div>
    </div>
  );
}
