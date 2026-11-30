import { beforeEach, describe, expect, it, vi } from "vitest";

const SESSION = "22222222-2222-4222-8222-222222222222";
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

type Row = Record<string, unknown>;
let db: Record<string, Row[]>;
let user: { id: string } | null;
let signed: { bucket: string; path: string; seconds: number }[];
let missing: boolean;

function table(name: string) {
  const filters: ((row: Row) => boolean)[] = [];
  let newestFirst = false;
  const run = () => {
    const matched = (db[name] ?? []).filter((row) => filters.every((f) => f(row)));
    return newestFirst ? matched.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))) : matched;
  };
  const query = {
    select: () => query,
    eq: (column: string, value: unknown) => (filters.push((row) => row[column] === value), query),
    is: (column: string, value: unknown) => (filters.push((row) => row[column] === value), query),
    order: () => ((newestFirst = true), query),
    limit: () => query,
    maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
    then: (resolve: (value: unknown) => unknown) => resolve({ data: run(), error: null }),
  };
  return query;
}

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user } }) },
    from: table,
    storage: {
      from: (bucket: string) => ({
        createSignedUrl: async (path: string, seconds: number) => {
          if (missing) return { data: null, error: { message: "Object not found" } };
          signed.push({ bucket, path, seconds });
          return { data: { signedUrl: `https://storage.test/${path}` }, error: null };
        },
      }),
    },
  }),
}));

const { GET } = await import("@/app/api/reports/media/route");
const get = (query = `session_id=${SESSION}&answer_index=0`) =>
  GET(new Request(`http://app.test/api/reports/media?${query}`));

const upload = (overrides: Row = {}) => ({
  answer_id: "a0",
  user_id: "alice",
  kind: "audio",
  bucket: "answer-audio",
  storage_path: "alice/s/a0/x.webm",
  status: "processed",
  created_at: daysAgo(1),
  deleted_at: null,
  ...overrides,
});

beforeEach(() => {
  user = { id: "alice" };
  signed = [];
  missing = false;
  db = {
    session_questions: [{ id: "q0", session_id: SESSION, position: 0 }],
    answers: [{ id: "a0", session_question_id: "q0" }],
    uploads: [upload()],
    consents: [{ user_id: "alice", model_training: false, hr_rater_sharing: false }],
    retention_settings: [{ key: "answer_media_days", value: "7" }],
  };
});

describe("GET /api/reports/media", () => {
  it("gives a short-lived link to the answer recording", async () => {
    const response = await get();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = await response.json();
    expect(body).toMatchObject({ kind: "audio", url: "https://storage.test/alice/s/a0/x.webm", expires_in: 600 });
    expect(new Date(body.available_until).getTime()).toBe(
      new Date(db.uploads[0].created_at as string).getTime() + 7 * 86_400_000,
    );
    expect(signed).toEqual([{ bucket: "answer-audio", path: "alice/s/a0/x.webm", seconds: 600 }]);
  });

  it("signs the newest analysed upload, including video", async () => {
    db.uploads.push(
      upload({ kind: "video", bucket: "answer-videos", storage_path: "alice/s/a0/new.mp4", created_at: daysAgo(0.5) }),
      upload({ storage_path: "alice/s/a0/failed.webm", status: "failed", created_at: daysAgo(0.1) }),
    );
    expect(await (await get()).json()).toMatchObject({ kind: "video", url: "https://storage.test/alice/s/a0/new.mp4" });
  });

  it("never lets a link outlive the file", async () => {
    db.uploads = [upload({ created_at: new Date(Date.now() - 7 * 86_400_000 + 60_000).toISOString() })];
    const { expires_in } = await (await get()).json();
    expect(expires_in).toBeGreaterThan(0);
    expect(expires_in).toBeLessThanOrEqual(60);
  });

  it("answers 410 after 7 days even before the nightly cleanup ran", async () => {
    db.uploads = [upload({ created_at: daysAgo(7.1) })];
    expect((await get()).status).toBe(410);
    expect(signed).toEqual([]);
  });

  it("still plays older audio the user agreed to keep, but never older video", async () => {
    db.consents[0].model_training = true;
    db.uploads = [upload({ created_at: daysAgo(30) })];
    expect(await (await get()).json()).toMatchObject({ available_until: null, expires_in: 600 });
    db.uploads = [upload({ kind: "video", bucket: "answer-videos", created_at: daysAgo(30) })];
    expect((await get()).status).toBe(410);
  });

  it.each([
    ["deleted", { deleted_at: daysAgo(0) }],
    ["never analysed", { status: "failed" }],
  ])("answers 410 when the recording is %s", async (_, overrides) => {
    db.uploads = [upload(overrides)];
    expect((await get()).status).toBe(410);
  });

  it("answers 410 when storage no longer has the file", async () => {
    missing = true;
    expect((await get()).status).toBe(410);
  });

  it("answers 404 for a session the user cannot see or an unknown answer", async () => {
    db.session_questions = [];
    expect((await get()).status).toBe(404);
    db.session_questions = [{ id: "q0", session_id: SESSION, position: 0 }];
    db.answers = [];
    expect((await get()).status).toBe(404);
  });

  it.each([
    "session_id=abc&answer_index=0",
    `session_id=${SESSION}`,
    `session_id=${SESSION}&answer_index=-1`,
    `session_id=${SESSION}&answer_index=1.5`,
    `session_id=${SESSION}&answer_index=`,
  ])("rejects %s", async (query) => {
    expect((await get(query)).status).toBe(400);
  });

  it("rejects a signed-out visitor", async () => {
    user = null;
    expect((await get()).status).toBe(401);
  });

  it("fails closed when the retention setting is missing", async () => {
    db.retention_settings = [];
    expect((await get()).status).toBe(500);
    expect(signed).toEqual([]);
  });
});
