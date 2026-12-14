import sessionSettings from "@echocv/shared/session.json";

export type CaptureError = "denied" | "missing" | "busy" | "unsupported" | "error";

export const CAPTURE_ERROR_TEXT: Record<CaptureError, string> = {
  denied:
    "Akses kamera atau mikrofon ditolak. Izinkan lewat ikon gembok di bilah alamat, lalu coba lagi.",
  missing: "Kamera atau mikrofon tidak ditemukan. Sambungkan perangkat, lalu coba lagi.",
  busy: "Kamera atau mikrofon sedang dipakai aplikasi lain. Tutup aplikasi itu, lalu coba lagi.",
  unsupported:
    "Browser ini tidak bisa membuka kamera. Gunakan Chrome, Edge atau Firefox terbaru lewat https.",
  error: "Kamera tidak bisa dibuka. Coba lagi.",
};

export const CAPTURE_ERROR_TEXT_EN: Record<CaptureError, string> = {
  denied: "Camera or microphone access was blocked. Allow it from the lock icon in the address bar, then try again.",
  missing: "No camera or microphone was found. Connect one, then try again.",
  busy: "The camera or microphone is being used by another app. Close that app, then try again.",
  unsupported: "This browser cannot open the camera. Use the latest Chrome, Edge or Firefox over https.",
  error: "The camera could not be opened. Try again.",
};

export function captureErrorText(error: CaptureError, locale: "id" | "en" = "id"): string {
  return (locale === "en" ? CAPTURE_ERROR_TEXT_EN : CAPTURE_ERROR_TEXT)[error];
}

export function captureError(err: unknown): CaptureError {
  const name = err instanceof Error || err instanceof DOMException ? err.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "missing";
  if (name === "NotReadableError" || name === "AbortError") return "busy";
  if (name === "TypeError") return "unsupported";
  return "error";
}

export const CAPTURE_CONSTRAINTS: MediaStreamConstraints = {
  video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
  audio: { echoCancellation: true, noiseSuppression: true },
};

export function micLevel(samples: Uint8Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (const s of samples) sum += ((s - 128) / 128) ** 2;
  return Math.min(1, Math.sqrt(sum / samples.length) * 5);
}

export function meanLuma(rgba: Uint8ClampedArray): number {
  const n = rgba.length / 4;
  if (n === 0) return 0;
  let sum = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    sum += 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
  }
  return sum / n;
}

export const DARK_LUMA = 70;

export function audioMimeType(
  isSupported: (type: string) => boolean = (t) => MediaRecorder.isTypeSupported(t),
): string | undefined {
  return ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find(isSupported);
}

export function videoMimeType(
  isSupported: (type: string) => boolean = (t) => MediaRecorder.isTypeSupported(t),
): string | undefined {
  return ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"].find(isSupported);
}

export type AnswerRecorder = { stop: () => Promise<Blob> };

export function startAudioRecorder(stream: MediaStream): AnswerRecorder {
  const mimeType = audioMimeType();
  return record(new MediaStream(stream.getAudioTracks()), mimeType ? { mimeType } : undefined);
}

export function startVideoRecorder(stream: MediaStream): AnswerRecorder {
  const { videoKbps, audioKbps } = sessionSettings.liveVideo;
  const mimeType = videoMimeType();
  return record(new MediaStream(stream.getTracks()), {
    ...(mimeType ? { mimeType } : {}),
    videoBitsPerSecond: videoKbps * 1000,
    audioBitsPerSecond: audioKbps * 1000,
  });
}

function record(stream: MediaStream, options?: MediaRecorderOptions): AnswerRecorder {
  const recorder = new MediaRecorder(stream, options);
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  recorder.start(1000);
  return {
    stop: () =>
      new Promise<Blob>((resolve, reject) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType }));
        recorder.onerror = () => reject(new Error("Recording failed"));
        recorder.stop();
      }),
  };
}
