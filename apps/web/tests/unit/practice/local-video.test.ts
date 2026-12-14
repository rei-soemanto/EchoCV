import session from "@echocv/shared/session.json";
import { describe, expect, it } from "vitest";

import {
  clearLocalVideos,
  deleteLocalVideo,
  loadLocalVideo,
  type LocalVideo,
  purgeExpiredVideos,
  replaceLocalVideo,
  type VideoStore,
} from "@/lib/practice/local-video";

const DAY = 86_400_000;
const SESSION = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

function memoryStore() {
  const rows = new Map<string, LocalVideo>();
  const store: VideoStore = {
    get: async (key) => rows.get(key) ?? null,
    put: async (row) => void rows.set(row.key, row),
    remove: async (key) => void rows.delete(key),
    removeSavedBefore: async (time) => {
      for (const [key, row] of rows) if (row.savedAt <= time) rows.delete(key);
    },
    clear: async () => rows.clear(),
  };
  return { rows, store: async () => store };
}

const broken = async (): Promise<VideoStore> => {
  throw new DOMException("blocked", "SecurityError");
};
const video = (text: string) => new Blob([text], { type: "video/webm" });

describe("local live videos", () => {
  it("keeps one video per question and gives it back with its last day", async () => {
    const { store } = memoryStore();
    await replaceLocalVideo(SESSION, 0, video("first"), store, () => 1000);
    await replaceLocalVideo(SESSION, 1, video("second"), store, () => 1000);
    const found = await loadLocalVideo(SESSION, 0, store, () => 2000);
    expect(await found!.blob.text()).toBe("first");
    expect(found!.availableUntil).toBe(new Date(1000 + session.liveVideo.keepDays * DAY).toISOString());
    expect(await loadLocalVideo(OTHER, 0, store, () => 2000)).toBeNull();
  });

  it("replaces the video when the answer is recorded again", async () => {
    const { rows, store } = memoryStore();
    await replaceLocalVideo(SESSION, 0, video("old"), store, () => 1000);
    await replaceLocalVideo(SESSION, 0, video("new"), store, () => 2000);
    expect(rows.size).toBe(1);
    expect(await (await loadLocalVideo(SESSION, 0, store, () => 2000))!.blob.text()).toBe("new");
  });

  it("drops the old video when the new recording has none, so the report never shows the wrong take", async () => {
    const { rows, store } = memoryStore();
    await replaceLocalVideo(SESSION, 0, video("old"), store, () => 1000);
    await replaceLocalVideo(SESSION, 0, null, store, () => 2000);
    expect(rows.size).toBe(0);
  });

  it("drops the old video when the new one cannot be saved", async () => {
    const { rows, store } = memoryStore();
    await replaceLocalVideo(SESSION, 0, video("old"), store, () => 1000);
    const full = async () => ({
      ...(await store()),
      put: async () => {
        throw new DOMException("full", "QuotaExceededError");
      },
    });
    await replaceLocalVideo(SESSION, 0, video("new"), full, () => 2000);
    expect(rows.size).toBe(0);
  });

  it("is gone after the limit and is deleted by the clean-up", async () => {
    const { rows, store } = memoryStore();
    const limit = session.liveVideo.keepDays * DAY;
    await replaceLocalVideo(SESSION, 0, video("old"), store, () => 0);
    await replaceLocalVideo(SESSION, 1, video("fresh"), store, () => 1);
    expect(await loadLocalVideo(SESSION, 0, store, () => limit)).toBeNull();
    await purgeExpiredVideos(store, () => limit);
    expect([...rows.keys()]).toEqual([`${SESSION}:1`]);
  });

  it("deletes one video or all of them", async () => {
    const { rows, store } = memoryStore();
    for (const position of [0, 1, 2]) await replaceLocalVideo(SESSION, position, video("x"), store);
    await deleteLocalVideo(SESSION, 1, store);
    expect(rows.size).toBe(2);
    await clearLocalVideos(store);
    expect(rows.size).toBe(0);
  });

  it("never throws when the browser blocks storage", async () => {
    await expect(replaceLocalVideo(SESSION, 0, video("x"), broken)).resolves.toBeUndefined();
    await expect(loadLocalVideo(SESSION, 0, broken)).resolves.toBeNull();
    await expect(purgeExpiredVideos(broken)).resolves.toBeUndefined();
    await expect(clearLocalVideos(broken)).resolves.toBeUndefined();
  });
});
