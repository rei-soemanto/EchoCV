import { describe, expect, it, vi } from "vitest";

import { isFresh, loadAnswerMedia } from "@/lib/report/playback";

const SESSION = "11111111-1111-4111-8111-111111111111";

function reply(status: number, body: unknown = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

describe("loadAnswerMedia", () => {
  it("asks the media endpoint for the answer and returns a fresh link", async () => {
    const fetchImpl = vi.fn(async () =>
      reply(200, { kind: "audio", url: "https://storage/a.webm", expires_in: 600, available_until: "2026-12-10T00:00:00Z" }),
    );
    const media = await loadAnswerMedia(SESSION, 2, fetchImpl as unknown as typeof fetch, () => 1_000);
    expect(fetchImpl).toHaveBeenCalledWith(`/api/reports/media?session_id=${SESSION}&answer_index=2`, { cache: "no-store" });
    expect(media).toEqual({
      ok: true,
      kind: "audio",
      url: "https://storage/a.webm",
      expiresAt: 1_000 + 570_000,
      availableUntil: "2026-12-10T00:00:00Z",
    });
    expect(isFresh(media, 2_000)).toBe(true);
    expect(isFresh(media, 1_000 + 570_000)).toBe(false);
  });

  it("says the recording is gone after the 7 days (410) or when the answer is missing", async () => {
    for (const status of [410, 404]) {
      const media = await loadAnswerMedia(SESSION, 0, (async () => reply(status)) as unknown as typeof fetch);
      expect(media).toEqual({ ok: false, reason: "gone" });
      expect(isFresh(media)).toBe(false);
    }
  });

  it("reports an error for server failures, bad bodies and network errors", async () => {
    const cases: (() => Promise<Response>)[] = [
      async () => reply(500),
      async () => reply(200, { kind: "image", url: "x" }),
      async () => new Response("not json", { status: 200 }),
      async () => {
        throw new TypeError("offline");
      },
    ];
    for (const fetchImpl of cases) {
      expect(await loadAnswerMedia(SESSION, 0, fetchImpl as unknown as typeof fetch)).toEqual({ ok: false, reason: "error" });
    }
  });

  it("keeps video for Upload mode answers", async () => {
    const media = await loadAnswerMedia(
      SESSION,
      0,
      (async () => reply(200, { kind: "video", url: "https://storage/v.mp4", expires_in: 60, available_until: null })) as unknown as typeof fetch,
    );
    expect(media).toMatchObject({ ok: true, kind: "video", availableUntil: null });
  });
});
