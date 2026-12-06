import { beforeEach, describe, expect, it, vi } from "vitest";
import config from "@echocv/shared/auth.json";

type Row = Record<string, unknown>;
let tables: Record<string, Row[]>;
let jar: Map<string, string>;
let sent: { to: string; code: string }[];
let mailFails: boolean;
let sessions: { type: string; token_hash: string }[];
let remembered: (boolean | undefined)[];
let signedOutOthers: number;
let passwordsReplaced: number;
let authUsers: Set<string>;

type Filter = (key: string, value: string) => Query;
type Query = Record<"select" | "delete", () => Query> &
  Record<"insert" | "upsert" | "update", (row: Row) => Query> &
  Record<"eq" | "lt" | "gt" | "gte", Filter> & {
    maybeSingle: () => Promise<unknown>;
    then: (resolve: (value: unknown) => unknown) => unknown;
  };

function query(name: string) {
  const filters: ((row: Row) => boolean)[] = [];
  let op = "select";
  let payload: Row = {};
  let single = false;
  const run = () => {
    const rows = (tables[name] ??= []);
    const hits = rows.filter((row) => filters.every((filter) => filter(row)));
    if (op === "insert") rows.push({ created_at: new Date().toISOString(), ...payload });
    if (op === "upsert") tables[name] = [...rows.filter((row) => row.email !== payload.email), { ...payload }];
    if (op === "delete") tables[name] = rows.filter((row) => !hits.includes(row));
    if (op === "update") for (const row of hits) Object.assign(row, payload);
    const copies = hits.map((row) => ({ ...row }));
    return { data: single ? (copies[0] ?? null) : copies, count: hits.length, error: null };
  };
  const compare = (test: (a: string, b: string) => boolean): Filter => (key, value) =>
    (filters.push((row) => test(String(row[key]), value)), builder);
  const builder: Query = {
    select: () => builder,
    insert: (row: Row) => ((op = "insert"), (payload = row), builder),
    upsert: (row: Row) => ((op = "upsert"), (payload = row), builder),
    update: (row: Row) => ((op = "update"), (payload = row), builder),
    delete: () => ((op = "delete"), builder),
    eq: compare((a, b) => a === b),
    lt: compare((a, b) => a < b),
    gt: compare((a, b) => a > b),
    gte: compare((a, b) => a >= b),
    maybeSingle: async () => ((single = true), run()),
    then: (resolve: (value: unknown) => unknown) => resolve(run()),
  };
  return builder;
}

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { value: jar.get(name) } : undefined),
    set: (name: string, value: string) => (value ? jar.set(name, value) : jar.delete(name)),
  }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: query,
    auth: {
      admin: {
        generateLink: async ({ type, email }: { type: string; email: string }) =>
          type === "recovery" && !authUsers.has(email)
            ? { data: null, error: { status: 404, code: "user_not_found", message: "User not found" } }
            : { data: { user: { id: "user-1" }, properties: { hashed_token: "hashed", verification_type: "magiclink" } }, error: null },
        updateUserById: async () => (passwordsReplaced++, { error: null }),
      },
    },
  }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async (remember?: boolean) => {
    remembered.push(remember);
    return {
      auth: {
        verifyOtp: async (input: { type: string; token_hash: string }) => (sessions.push(input), { error: null }),
        signOut: async () => (signedOutOthers++, { error: null }),
      },
    };
  },
}));
vi.mock("@/lib/db/mailer", () => ({
  mailerReady: () => true,
  sendCode: async (to: string, code: string) => {
    if (mailFails) throw new Error("smtp");
    sent.push({ to, code });
  },
}));

const { POST: start } = await import("@/app/api/auth/sign-in/route");
const { POST: verify } = await import("@/app/api/auth/verify/route");
const { POST: resend } = await import("@/app/api/auth/resend/route");
const { hashPassword, passwordMatches } = await import("@/lib/db/sign-in");
const { sessionCookieOptions, REMEMBER_SECONDS } = await import("@/lib/supabase/session-cookie");

const post = (body: unknown) => new Request("http://app.test/api/auth/x", { method: "POST", body: JSON.stringify(body) });
const email = "user@example.test";
const password = "Tr4in-Bridge-Moon!9";
const signIn = (changes: Row = {}) => start(post({ email, password, next: "/dashboard", ...changes }));
const lastCode = () => sent.at(-1)!.code;
const wrongCode = () => (lastCode() === "000000" ? "000001" : "000000");

async function withAccount() {
  tables.password_credentials = [{ email, password_hash: await hashPassword(password) }];
  authUsers.add(email);
}

beforeEach(() => {
  tables = {};
  jar = new Map();
  sent = [];
  mailFails = false;
  sessions = [];
  remembered = [];
  signedOutOthers = 0;
  passwordsReplaced = 0;
  authUsers = new Set();
  vi.useRealTimers();
  vi.stubEnv("SUPABASE_SECRET_KEY", "secret");
});

describe("password hashing", () => {
  it("salts each hash and matches only the right password", async () => {
    const hash = await hashPassword(password);
    expect(hash).not.toContain(password);
    expect(await hashPassword(password)).not.toBe(hash);
    expect(await passwordMatches(password, hash)).toBe(true);
    expect(await passwordMatches("wrong password", hash)).toBe(false);
    expect(await passwordMatches(password, undefined)).toBe(false);
  });
});

describe("password then code", () => {
  it("opens no session until the emailed code is verified", async () => {
    await withAccount();
    expect((await signIn()).status).toBe(200);
    expect(sessions).toEqual([]);
    expect(sent).toHaveLength(1);
    expect(JSON.stringify(tables.sign_in_challenges)).not.toContain(lastCode());
    const response = await verify(post({ code: lastCode() }));
    expect(await response.json()).toEqual({ next: "/dashboard" });
    expect(sessions).toEqual([{ type: "magiclink", token_hash: "hashed" }]);
    expect(passwordsReplaced).toBe(0);
  });

  it("says when the email is not registered, and when the password is wrong", async () => {
    await withAccount();
    const wrong = await signIn({ password: "not the password" });
    const unknown = await signIn({ email: "nobody@example.test" });
    expect([wrong.status, await wrong.json()]).toEqual([401, { code: "wrong_credentials" }]);
    expect([unknown.status, await unknown.json()]).toEqual([404, { code: "not_registered" }]);
    expect(sent).toEqual([]);
  });

  it("tells an account without a password to reset or use Google", async () => {
    authUsers.add(email);
    const response = await signIn();
    expect([response.status, await response.json()]).toEqual([409, { code: "no_password" }]);
    expect(sent).toEqual([]);
  });

  it("locks password guessing after the limit", async () => {
    await withAccount();
    for (let i = 0; i < config.passwordTries; i++) await signIn({ password: "guess" });
    expect((await signIn()).status).toBe(429);
  });

  it("works once only", async () => {
    await withAccount();
    await signIn();
    const token = jar.get("echocv-challenge")!;
    await verify(post({ code: lastCode() }));
    jar.set("echocv-challenge", token);
    expect((await verify(post({ code: lastCode() }))).status).toBe(410);
    expect(sessions).toHaveLength(1);
  });

  it("dies after too many wrong codes, even if the next one is right", async () => {
    await withAccount();
    await signIn();
    for (let i = 0; i < config.codeAttempts; i++) expect((await verify(post({ code: wrongCode() }))).status).toBe(401);
    expect((await verify(post({ code: lastCode() }))).status).toBe(410);
    expect(sessions).toEqual([]);
  });

  it("expires", async () => {
    await withAccount();
    await signIn();
    vi.useFakeTimers({ now: Date.now() + (config.codeMinutes + 1) * 60_000 });
    expect((await verify(post({ code: lastCode() }))).status).toBe(410);
    expect(sessions).toEqual([]);
  });

  it("is useless without the browser that asked for it", async () => {
    await withAccount();
    await signIn();
    jar.clear();
    expect((await verify(post({ code: lastCode() }))).status).toBe(410);
  });

  it.each(["", "12345", "abcdef", "1234567"])("rejects the code %j", async (code) => {
    expect((await verify(post({ code }))).status).toBe(400);
  });

  it("makes the resend wait, then replaces the old code", async () => {
    await withAccount();
    await signIn();
    const first = lastCode();
    expect((await resend()).status).toBe(429);
    vi.useFakeTimers({ now: Date.now() + (config.resendSeconds + 1) * 1000 });
    expect((await resend()).status).toBe(200);
    if (lastCode() !== first) expect((await verify(post({ code: first }))).status).toBe(401);
    expect((await verify(post({ code: lastCode() }))).status).toBe(200);
  });

  it("limits how many codes one address receives", async () => {
    await withAccount();
    for (let i = 0; i < config.codesPerEmailPerHour; i++) expect((await signIn()).status).toBe(200);
    expect((await signIn()).status).toBe(429);
    expect(sent).toHaveLength(config.codesPerEmailPerHour);
  });

  it("keeps no challenge when the email cannot be sent", async () => {
    await withAccount();
    mailFails = true;
    expect((await signIn()).status).toBe(502);
    expect(tables.sign_in_challenges).toEqual([]);
    expect(jar.has("echocv-challenge")).toBe(false);
  });

  it.each([true, false])("carries remember me %s into the session", async (remember) => {
    await withAccount();
    await signIn({ remember });
    await verify(post({ code: lastCode() }));
    expect(remembered).toEqual([remember]);
    expect(jar.get("echocv-remember")).toBe(remember ? "1" : "0");
  });
});

describe("creating or resetting a password", () => {
  it("saves the new password only after the code, then signs out other devices", async () => {
    await signIn({ mode: "sign-up", email: " New@Example.test " });
    expect(tables.password_credentials ?? []).toEqual([]);
    expect((await verify(post({ code: lastCode() }))).status).toBe(200);
    const [saved] = tables.password_credentials;
    expect(saved).toMatchObject({ email: "new@example.test", user_id: "user-1" });
    expect(await passwordMatches(password, String(saved.password_hash))).toBe(true);
    expect([passwordsReplaced, signedOutOthers]).toEqual([1, 1]);
  });
});

describe("sign up and reset rules", () => {
  it("refuses to register the same email twice", async () => {
    await withAccount();
    const response = await signIn({ mode: "sign-up", email: email.toUpperCase() });
    expect([response.status, await response.json()]).toEqual([409, { code: "already_registered" }]);
    expect(sent).toEqual([]);
  });

  it("refuses to sign up an email that exists without a password, such as a Google account", async () => {
    authUsers.add(email);
    expect((await signIn({ mode: "sign-up" })).status).toBe(409);
    expect(sent).toEqual([]);
  });

  it("resets only a registered email", async () => {
    expect((await signIn({ mode: "reset", email: "nobody@example.test" })).status).toBe(404);
    await withAccount();
    expect((await signIn({ mode: "reset" })).status).toBe(200);
    expect(sent).toHaveLength(1);
  });

  it.each(["Password1!", "short1A!", "alllowercase99!", "NOLOWERCASE99!", "NoNumbersHere!!", "NoSymbols1234Aa"])(
    "refuses the weak password %j on sign up and reset",
    async (weak) => {
      for (const mode of ["sign-up", "reset"]) {
        const response = await signIn({ mode, email: "fresh@example.test", password: weak });
        expect([response.status, await response.json()]).toEqual([400, { code: "weak_password" }]);
      }
      expect(sent).toEqual([]);
    },
  );

  it("does not enforce strength when signing in with an older password", async () => {
    await withAccount();
    tables.password_credentials = [{ email, password_hash: await hashPassword("old") }];
    expect((await signIn({ password: "old" })).status).toBe(200);
  });

  it("rejects an unknown mode", async () => {
    expect((await signIn({ mode: "delete" })).status).toBe(400);
  });
});

describe("remember me cookies", () => {
  const options = { path: "/", maxAge: 34_560_000 };

  it("ends with the browser when off, lasts the configured days when on", () => {
    expect(sessionCookieOptions(options, "0")).toEqual({ path: "/" });
    expect(sessionCookieOptions(options, "1")).toEqual({ path: "/", maxAge: REMEMBER_SECONDS });
  });

  it("leaves older sessions and cookie removal alone", () => {
    expect(sessionCookieOptions(options, undefined)).toEqual(options);
    expect(sessionCookieOptions({ maxAge: 0 }, "0")).toEqual({ maxAge: 0 });
  });
});
