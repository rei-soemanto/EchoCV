import sessionSettings from "@echocv/shared/session.json";

const DATABASE = "echocv-live-videos";
const TABLE = "videos";
const SAVED_AT = "savedAt";
const KEEP_MS = sessionSettings.liveVideo.keepDays * 86_400_000;

export type LocalVideo = { key: string; blob: Blob; savedAt: number };

export type VideoStore = {
  get: (key: string) => Promise<LocalVideo | null>;
  put: (row: LocalVideo) => Promise<void>;
  remove: (key: string) => Promise<void>;
  removeSavedBefore: (time: number) => Promise<void>;
  clear: () => Promise<void>;
};

type OpenStore = () => Promise<VideoStore>;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(TABLE, { keyPath: "key" }).createIndex(SAVED_AT, SAVED_AT);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("The video store is blocked"));
  });
}

async function run<T>(mode: IDBTransactionMode, work: (table: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(TABLE, mode);
      const request = work(transaction.objectStore(TABLE));
      transaction.oncomplete = () => resolve(request ? request.result : undefined);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

const browserStore: OpenStore = async () => ({
  get: async (key) => (await run<LocalVideo | undefined>("readonly", (table) => table.get(key))) ?? null,
  put: async (row) => {
    await run("readwrite", (table) => table.put(row));
  },
  remove: async (key) => {
    await run("readwrite", (table) => table.delete(key));
  },
  removeSavedBefore: async (time) => {
    await run("readwrite", (table) => {
      const cursor = table.index(SAVED_AT).openKeyCursor(IDBKeyRange.upperBound(time));
      cursor.onsuccess = () => {
        if (!cursor.result) return;
        table.delete(cursor.result.primaryKey);
        cursor.result.continue();
      };
    });
  },
  clear: async () => {
    await run("readwrite", (table) => table.clear());
  },
});

const keyOf = (sessionId: string, position: number) => `${sessionId}:${position}`;

async function quietly<T>(work: () => Promise<T>): Promise<T | null> {
  try {
    return await work();
  } catch {
    return null;
  }
}

export async function replaceLocalVideo(
  sessionId: string,
  position: number,
  blob: Blob | null,
  open: OpenStore = browserStore,
  now: () => number = Date.now,
): Promise<void> {
  await deleteLocalVideo(sessionId, position, open);
  if (!blob?.size) return;
  await purgeExpiredVideos(open, now);
  await quietly(async () => (await open()).put({ key: keyOf(sessionId, position), blob, savedAt: now() }));
}

export async function loadLocalVideo(
  sessionId: string,
  position: number,
  open: OpenStore = browserStore,
  now: () => number = Date.now,
): Promise<{ blob: Blob; availableUntil: string } | null> {
  const row = await quietly(async () => (await open()).get(keyOf(sessionId, position)));
  if (!row || row.savedAt + KEEP_MS <= now()) return null;
  return { blob: row.blob, availableUntil: new Date(row.savedAt + KEEP_MS).toISOString() };
}

export async function deleteLocalVideo(sessionId: string, position: number, open: OpenStore = browserStore): Promise<void> {
  await quietly(async () => (await open()).remove(keyOf(sessionId, position)));
}

export async function purgeExpiredVideos(open: OpenStore = browserStore, now: () => number = Date.now): Promise<void> {
  await quietly(async () => (await open()).removeSavedBefore(now() - KEEP_MS));
}

export async function clearLocalVideos(open: OpenStore = browserStore): Promise<void> {
  await quietly(async () => (await open()).clear());
}
