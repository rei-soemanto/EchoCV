import { defineCopy, type Locale } from "@/lib/i18n/locale";
import type { VisualMetrics } from "@/lib/vision/answer-tracker";


export type UploadTicket = { uploadId: string; bucket: string; path: string; token: string };

export type StorageUpload = (
  ticket: UploadTicket,
  audio: Blob,
  contentType: string,
) => Promise<{ error: unknown }>;

export type SubmitResult =
  | { ok: true }
  | { ok: false; next: "retry" | "rerecord"; ticket?: UploadTicket; message: string };

const COPY = defineCopy({
  id: {
    busy: "Layanan analisis sedang sibuk. Coba kirim lagi sebentar lagi.",
    unusable: "Rekaman ini tidak bisa dianalisis. Silakan rekam ulang jawaban Anda.",
    network: "Jawaban belum terkirim. Periksa koneksi internet, lalu coba lagi.",
  },
  en: {
    busy: "The analysis service is busy. Try sending again in a moment.",
    unusable: "This recording cannot be analysed. Please record your answer again.",
    network: "Your answer was not sent. Check your internet connection, then try again.",
  },
});

async function errorText(res: Response, fallback: string): Promise<string> {
  const body = (await res.json().catch(() => null)) as { error?: unknown } | null;
  return typeof body?.error === "string" ? body.error : fallback;
}

export async function completeUpload(
  ticket: UploadTicket,
  metrics: VisualMetrics | null,
  fetcher: typeof fetch = fetch,
  locale: Locale = "id",
): Promise<SubmitResult> {
  const { busy: BUSY, unusable: UNUSABLE, network: NETWORK } = COPY[locale];
  let res: Response;
  try {
    res = await fetcher(`/api/uploads/${ticket.uploadId}/complete`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(metrics ? { visual_metrics: metrics } : {}),
    });
  } catch {
    return { ok: false, next: "retry", ticket, message: NETWORK };
  }
  if (res.ok) return { ok: true };
  if (res.status === 503) return { ok: false, next: "retry", ticket, message: BUSY };
  if (res.status === 422) return { ok: false, next: "rerecord", message: UNUSABLE };
  return { ok: false, next: "rerecord", message: await errorText(res, UNUSABLE) };
}

export async function submitAnswer(
  input: { sessionQuestionId: string; audio: Blob; metrics: VisualMetrics | null },
  upload: StorageUpload,
  fetcher: typeof fetch = fetch,
  locale: Locale = "id",
): Promise<SubmitResult> {
  const { network: NETWORK } = COPY[locale];
  const contentType = input.audio.type || "audio/webm";
  let res: Response;
  try {
    res = await fetcher("/api/uploads", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ session_question_id: input.sessionQuestionId, content_type: contentType }),
    });
  } catch {
    return { ok: false, next: "retry", message: NETWORK };
  }
  if (res.status >= 500) return { ok: false, next: "retry", message: NETWORK };
  if (!res.ok) return { ok: false, next: "rerecord", message: await errorText(res, NETWORK) };
  const body = (await res.json()) as { upload_id: string; bucket: string; path: string; token: string };
  const ticket: UploadTicket = { uploadId: body.upload_id, bucket: body.bucket, path: body.path, token: body.token };

  const { error } = await upload(ticket, input.audio, contentType);
  if (error) return { ok: false, next: "retry", message: NETWORK };
  return completeUpload(ticket, input.metrics, fetcher, locale);
}
