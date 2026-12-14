import { loadLocalVideo } from "@/lib/practice/local-video";

export type AnswerMedia =
  | { ok: true; kind: "audio" | "video"; url: string; expiresAt: number; availableUntil: string | null; local?: true }
  | { ok: false; reason: "gone" | "error" };

const REFRESH_MARGIN_MS = 30_000;

export async function loadAnswerMedia(
  sessionId: string,
  answerIndex: number,
  fetchImpl: typeof fetch = fetch,
  now: () => number = Date.now,
): Promise<AnswerMedia> {
  const query = new URLSearchParams({ session_id: sessionId, answer_index: String(answerIndex) });
  let response: Response;
  try {
    response = await fetchImpl(`/api/reports/media?${query}`, { cache: "no-store" });
  } catch {
    return { ok: false, reason: "error" };
  }
  if (response.status === 410 || response.status === 404) return { ok: false, reason: "gone" };
  if (!response.ok) return { ok: false, reason: "error" };
  const body = (await response.json().catch(() => null)) as {
    kind?: string;
    url?: string;
    expires_in?: number;
    available_until?: string | null;
  } | null;
  if (!body || typeof body.url !== "string" || (body.kind !== "audio" && body.kind !== "video")) {
    return { ok: false, reason: "error" };
  }
  return {
    ok: true,
    kind: body.kind,
    url: body.url,
    expiresAt: now() + Math.max(0, (body.expires_in ?? 0) * 1000 - REFRESH_MARGIN_MS),
    availableUntil: body.available_until ?? null,
  };
}

type Sources = {
  local: typeof loadLocalVideo;
  server: typeof loadAnswerMedia;
  objectUrl: (blob: Blob) => string;
};

const BROWSER_SOURCES: Sources = {
  local: loadLocalVideo,
  server: loadAnswerMedia,
  objectUrl: (blob) => URL.createObjectURL(blob),
};

export async function loadPlayable(
  sessionId: string,
  answerIndex: number,
  sources: { [K in keyof Sources]: (...args: Parameters<Sources[K]>) => ReturnType<Sources[K]> } = BROWSER_SOURCES,
): Promise<AnswerMedia> {
  const video = await sources.local(sessionId, answerIndex);
  if (!video) return sources.server(sessionId, answerIndex);
  return {
    ok: true,
    kind: "video",
    url: sources.objectUrl(video.blob),
    expiresAt: Infinity,
    availableUntil: video.availableUntil,
    local: true,
  };
}

export function isFresh(media: AnswerMedia | null, now: number = Date.now()): media is Extract<AnswerMedia, { ok: true }> {
  return media !== null && media.ok && media.expiresAt > now;
}
