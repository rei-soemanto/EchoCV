import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const migrationsDir = join(__dirname, "../../../../../supabase/migrations");
const alice = "11111111-1111-4111-8111-111111111111";
const bob = "22222222-2222-4222-8222-222222222222";

const supabaseStub = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create schema storage;
  create table storage.buckets (
    id text primary key, name text not null, public boolean,
    file_size_limit bigint, allowed_mime_types text[]
  );
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  grant usage on schema public, auth, storage to authenticated, anon;
  grant execute on function auth.uid() to authenticated, anon;
`;

let db: PGlite;

async function asUser<T>(userId: string, run: () => Promise<T>): Promise<T> {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${userId}', false);`);
  try {
    return await run();
  } finally {
    await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false);");
  }
}

async function createSession(userId: string) {
  const { rows } = await db.query<{ id: string }>(
    `insert into public.practice_sessions (user_id, job_field, role, level, language, question_set, mode)
     values ($1, 'IT', 'Backend developer', 'fresh_graduate', 'id', 'behavioral', 'live') returning id`,
    [userId],
  );
  return rows[0].id;
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(supabaseStub);
  for (const file of readdirSync(migrationsDir).filter((name) => name.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(migrationsDir, file), "utf8"));
  }
  await db.exec(`
    grant select, insert, update, delete on all tables in schema public to authenticated, anon;
    grant select, insert, delete on storage.objects to authenticated;
    insert into auth.users (id) values ('${alice}'), ('${bob}');
  `);
}, 60_000);

afterAll(async () => {
  await db.close();
});

beforeEach(async () => {
  await db.exec("reset role; truncate public.practice_sessions, public.profiles, public.consents cascade;");
});

describe("data model migrations", () => {
  it("turns on row-level security for every public table", async () => {
    const { rows } = await db.query<{ relname: string; relrowsecurity: boolean }>(
      `select relname, relrowsecurity from pg_class
       where relnamespace = 'public'::regnamespace and relkind = 'r'`,
    );
    expect(rows.length).toBe(16);
    expect(rows.every((row) => row.relrowsecurity)).toBe(true);
  });

  it("creates private answer buckets with the upload limits", async () => {
    const { rows } = await db.query<{ id: string; public: boolean; file_size_limit: number }>(
      "select id, public, file_size_limit from storage.buckets order by id",
    );
    expect(rows).toEqual([
      { id: "answer-audio", public: false, file_size_limit: 52428800 },
      { id: "answer-videos", public: false, file_size_limit: 524288000 },
    ]);
  });
});

describe("password sign-in tables", () => {
  it("keeps password hashes, codes and attempts away from signed-in users", async () => {
    await db.exec(`
      insert into public.password_credentials (email, user_id, password_hash) values ('a@example.test', '${alice}', 'hash');
      insert into public.auth_attempts (bucket) values ('bucket');
      insert into public.sign_in_challenges (id, email, code_hash, next_path, locale, expires_at)
        values ('id', 'a@example.test', 'hash', '/dashboard', 'id', now());
    `);
    for (const table of ["password_credentials", "sign_in_challenges", "auth_attempts"]) {
      const seen = await asUser(alice, () => db.query(`select * from public.${table}`));
      expect(seen.rows).toEqual([]);
    }
  });
});

describe("retention settings", () => {
  it("lets signed-in users read the media retention limits but not change it", async () => {
    const seen = await asUser(alice, () =>
      db.query<{ key: string; value: string }>("select key, value from public.retention_settings order by key"),
    );
    expect(seen.rows).toEqual([
      { key: "answer_media_days", value: "7" },
      { key: "leftover_media_hours", value: "24" },
    ]);
    const changed = await asUser(alice, () => db.query("update public.retention_settings set value = 1 returning key"));
    expect(changed.rows).toEqual([]);
  });

  it("rejects a limit of zero or less", async () => {
    await expect(db.query("insert into public.retention_settings (key, value) values ('x', 0)")).rejects.toThrow(/check constraint/);
  });
});

describe("plans and payments", () => {
  const order = (id: string, userId: string, planId = "sprint", amount = 15000) =>
    db.query("insert into public.payment_orders (id, user_id, plan_id, amount_idr) values ($1, $2, $3, $4)", [id, userId, planId, amount]);
  const subscription = (userId: string) =>
    db.query<{ plan_id: string; days: number }>(
      "select plan_id, round(extract(epoch from ends_at - now()) / 86400)::int as days from public.subscriptions where user_id = $1",
      [userId],
    );

  const periods = (userId: string) =>
    db.query<{ plan_id: string; starts: number; ends: number }>(
      `select plan_id, round(extract(epoch from starts_at - now()) / 86400)::int as starts,
              round(extract(epoch from ends_at - now()) / 86400)::int as ends
       from public.subscription_periods where user_id = $1 order by starts_at`,
      [userId],
    );
  const chain = async (userId: string, planId: string, startDays: number, endDays: number, reset = true) => {
    if (reset) await db.exec("truncate public.subscription_periods, public.subscriptions;");
    await db.query(
      `insert into public.subscriptions (user_id, plan_id, starts_at, ends_at)
       values ($1, $2, now() + make_interval(days => $3), now() + make_interval(days => $4))`,
      [userId, planId, startDays, endDays],
    );
    await db.query(
      `insert into public.subscription_periods (user_id, plan_id, starts_at, ends_at)
       values ($1, $2, now() + make_interval(days => $3), now() + make_interval(days => $4))`,
      [userId, planId, startDays, endDays],
    );
  };

  beforeEach(async () => {
    await db.exec("truncate public.subscription_periods, public.payment_orders, public.subscriptions;");
  });

  it("lets anyone read the three paid plans but nobody change them", async () => {
    const seen = await asUser(alice, () =>
      db.query<{ id: string; price_idr: number; duration_days: number }>("select id, price_idr, duration_days from public.plans order by price_idr"),
    );
    expect(seen.rows).toEqual([
      { id: "sprint", price_idr: 15000, duration_days: 7 },
      { id: "premium", price_idr: 29000, duration_days: 30 },
      { id: "yearly", price_idr: 299000, duration_days: 365 },
    ]);
    const changed = await asUser(alice, () => db.query("update public.plans set price_idr = 1 returning id"));
    expect(changed.rows).toEqual([]);
  });

  it("shows a user only their own orders and subscription, and lets them write neither", async () => {
    await order("o-alice", alice);
    await order("o-bob", bob);
    await db.query("select public.complete_payment('o-bob', 't')");
    const orders = await asUser(alice, () => db.query<{ id: string }>("select id from public.payment_orders"));
    expect(orders.rows).toEqual([{ id: "o-alice" }]);
    const subs = await asUser(alice, () => db.query("select user_id from public.subscriptions"));
    expect(subs.rows).toEqual([]);
    await expect(
      asUser(alice, () => db.query("insert into public.payment_orders (id, user_id, plan_id, amount_idr) values ('x', $1, 'sprint', 1)", [alice])),
    ).rejects.toThrow(/row-level security/);
    const paid = await asUser(alice, () => db.query("update public.payment_orders set status = 'paid' returning id"));
    expect(paid.rows).toEqual([]);
  });

  it("activates the plan once even when the same payment is reported twice", async () => {
    await order("o1", alice);
    const first = await db.query<{ ok: boolean }>("select public.complete_payment('o1', 't1') as ok");
    const second = await db.query<{ ok: boolean }>("select public.complete_payment('o1', 't1') as ok");
    expect([first.rows[0].ok, second.rows[0].ok]).toEqual([true, false]);
    expect((await subscription(alice)).rows).toEqual([{ plan_id: "sprint", days: 7 }]);
  });

  it("queues a purchase made while a plan is running after that plan", async () => {
    await order("o1", alice);
    await order("o2", alice, "premium", 29000);
    await db.query("select public.complete_payment('o1', null)");
    await db.query("select public.complete_payment('o2', null)");
    expect((await subscription(alice)).rows).toEqual([{ plan_id: "premium", days: 37 }]);
    expect((await periods(alice)).rows).toEqual([
      { plan_id: "sprint", starts: 0, ends: 7 },
      { plan_id: "premium", starts: 7, ends: 37 },
    ]);
  });

  it("gives only Premium and Yearly a 7-day grace period", async () => {
    const { rows } = await db.query<{ id: string; grace_days: number }>("select id, grace_days from public.plans order by price_idr");
    expect(rows).toEqual([
      { id: "sprint", grace_days: 0 },
      { id: "premium", grace_days: 7 },
      { id: "yearly", grace_days: 7 },
    ]);
  });

  it("counts a renewal during the grace period from the old due date", async () => {
    await chain(alice, "premium", -33, -3);
    await order("o1", alice, "yearly", 299000);
    await db.query("select public.complete_payment('o1', null)");
    expect((await periods(alice)).rows.at(-1)).toEqual({ plan_id: "yearly", starts: -3, ends: 362 });
  });

  it("starts Sprint Pass bought during a grace period on the payment day", async () => {
    await chain(alice, "premium", -33, -3);
    await order("o1", alice);
    await db.query("select public.complete_payment('o1', null)");
    expect((await periods(alice)).rows.at(-1)).toEqual({ plan_id: "sprint", starts: 0, ends: 7 });
  });

  it("starts from the payment day once Sprint Pass or the grace period has ended", async () => {
    await chain(alice, "sprint", -8, -1);
    await order("o1", alice, "premium", 29000);
    await db.query("select public.complete_payment('o1', null)");
    expect((await periods(alice)).rows.at(-1)).toEqual({ plan_id: "premium", starts: 0, ends: 30 });
    await chain(alice, "premium", -40, -10);
    await order("o2", alice, "premium", 29000);
    await db.query("select public.complete_payment('o2', null)");
    expect((await periods(alice)).rows.at(-1)).toEqual({ plan_id: "premium", starts: 0, ends: 30 });
  });

  it("lets a user cancel a running Premium or Yearly plan once, without a grace period afterwards", async () => {
    await chain(alice, "premium", -10, 20);
    const first = await asUser(alice, () => db.query<{ ends: string | null }>("select public.cancel_subscription() as ends"));
    const again = await asUser(alice, () => db.query<{ ends: string | null }>("select public.cancel_subscription() as ends"));
    expect(first.rows[0].ends).not.toBeNull();
    expect(again.rows[0].ends).toBeNull();
    await db.exec(`update public.subscriptions set ends_at = now() - interval '2 days'`);
    await order("o1", alice, "premium", 29000);
    await db.query("select public.complete_payment('o1', null)");
    expect((await periods(alice)).rows.at(-1)).toEqual({ plan_id: "premium", starts: 0, ends: 30 });
  });

  it("brings the grace period back when a cancelled user buys again", async () => {
    await chain(alice, "premium", -10, 20);
    await asUser(alice, () => db.query("select public.cancel_subscription()"));
    await order("o1", alice, "yearly", 299000);
    await db.query("select public.complete_payment('o1', null)");
    const { rows } = await db.query<{ cancelled: boolean }>("select cancelled_at is not null as cancelled from public.subscriptions");
    expect(rows).toEqual([{ cancelled: false }]);
    expect((await periods(alice)).rows.at(-1)).toEqual({ plan_id: "yearly", starts: 20, ends: 385 });
  });

  it("does not cancel Sprint Pass or a plan already in its grace period", async () => {
    await chain(alice, "sprint", -2, 5);
    expect((await asUser(alice, () => db.query<{ ends: string | null }>("select public.cancel_subscription() as ends"))).rows[0].ends).toBeNull();
    await chain(alice, "premium", -33, -3);
    expect((await asUser(alice, () => db.query<{ ends: string | null }>("select public.cancel_subscription() as ends"))).rows[0].ends).toBeNull();
  });

  it("shows a user only their own plan periods", async () => {
    await chain(alice, "premium", -10, 20);
    await chain(bob, "sprint", -1, 6, false);
    const seen = await asUser(alice, () => db.query<{ plan_id: string }>("select plan_id from public.subscription_periods"));
    expect(seen.rows).toEqual([{ plan_id: "premium" }]);
  });

  it("does not let signed-in users run the activation themselves", async () => {
    await order("o1", alice);
    await expect(asUser(alice, () => db.query("select public.complete_payment('o1', null)"))).rejects.toThrow(/permission denied/);
  });
});

describe("scoring bands", () => {
  it("lets signed-in users read the seeded bands but not change them", async () => {
    const seen = await asUser(alice, () =>
      db.query<{ dimension: string; provisional: boolean }>("select dimension, provisional from public.scoring_bands order by dimension, language"),
    );
    expect(seen.rows.map((row) => row.dimension)).toEqual([
      "clarity_mixing", "eye_contact", "fillers", "pace", "pace", "pauses", "posture", "smile", "voice",
    ]);
    expect(seen.rows.every((row) => row.provisional)).toBe(true);
    const changed = await asUser(alice, () => db.query("update public.scoring_bands set ideal_low = 0 returning dimension"));
    expect(changed.rows).toEqual([]);
  });

  it("rejects a band whose ideal range sits outside its zero range", async () => {
    await expect(
      db.query(
        `insert into public.scoring_bands (dimension, metric, ideal_low, ideal_high, zero_low, zero_high, version)
         values ('test', 'x', 10, 5, 0, 20, '0')`,
      ),
    ).rejects.toThrow(/check constraint/);
  });
});

describe("row-level security", () => {
  it("lets a user read only their own sessions", async () => {
    await createSession(alice);
    await createSession(bob);
    const seen = await asUser(alice, () =>
      db.query<{ user_id: string }>("select user_id from public.practice_sessions"),
    );
    expect(seen.rows).toEqual([{ user_id: alice }]);
  });

  it("blocks inserting a session for someone else", async () => {
    await expect(
      asUser(alice, () => createSession(bob)),
    ).rejects.toThrow(/row-level security/);
  });

  it("blocks attaching a question to someone else's session", async () => {
    const bobSession = await createSession(bob);
    await expect(
      db.query(
        `insert into public.session_questions (session_id, user_id, position, question_id, question_text)
         values ($1, $2, 0, 'q1', 'Tell me about yourself')`,
        [bobSession, alice],
      ),
    ).rejects.toThrow(/foreign key/);
  });

  it("hides another user's stored answer files", async () => {
    await db.exec(`insert into storage.objects (bucket_id, name) values
      ('answer-audio', '${alice}/a.webm'), ('answer-audio', '${bob}/b.webm')`);
    const seen = await asUser(alice, () => db.query<{ name: string }>("select name from storage.objects"));
    expect(seen.rows).toEqual([{ name: `${alice}/a.webm` }]);
    await db.exec("truncate storage.objects");
  });

  it("returns nothing to a signed-out visitor", async () => {
    await createSession(alice);
    await db.exec("set role anon");
    const seen = await db.query("select * from public.practice_sessions");
    await db.exec("reset role");
    expect(seen.rows).toEqual([]);
  });
});

describe("business rules", () => {
  it("keeps the session mode and language fixed after creation (BR-25, BR-26)", async () => {
    const id = await createSession(alice);
    await expect(
      db.query("update public.practice_sessions set mode = 'upload' where id = $1", [id]),
    ).rejects.toThrow(/cannot change/);
    await expect(
      db.query("update public.practice_sessions set language = 'en' where id = $1", [id]),
    ).rejects.toThrow(/cannot change/);
    await db.query("update public.practice_sessions set status = 'finished' where id = $1", [id]);
  });

  it("requires a self-registered user to be 18 or older (BR-01)", async () => {
    const insertProfile = (dateOfBirth: string) =>
      db.query(
        `insert into public.profiles (id, full_name, date_of_birth, status, job_field, preferred_language)
         values ($1, 'Test User', $2, 'student', 'IT', 'id')`,
        [alice, dateOfBirth],
      );
    const seventeen = new Date();
    seventeen.setFullYear(seventeen.getFullYear() - 17);
    await expect(insertProfile(seventeen.toISOString().slice(0, 10))).rejects.toThrow(/18 or older/);
    await insertProfile("2000-01-01");
  });

  it("turns optional consents off by default (BR-02)", async () => {
    await db.query("insert into public.consents (user_id, analysis) values ($1, true)", [alice]);
    const { rows } = await db.query("select model_training, hr_rater_sharing from public.consents");
    expect(rows).toEqual([{ model_training: false, hr_rater_sharing: false }]);
  });

  it("keeps an upload inside its owner's storage folder", async () => {
    const session = await createSession(alice);
    const question = await db.query<{ id: string }>(
      `insert into public.session_questions (session_id, user_id, position, question_id, question_text)
       values ($1, $2, 0, 'q1', 'Tell me about yourself') returning id`,
      [session, alice],
    );
    const answer = await db.query<{ id: string }>(
      "insert into public.answers (session_question_id, user_id) values ($1, $2) returning id",
      [question.rows[0].id, alice],
    );
    await expect(
      db.query(
        `insert into public.uploads (answer_id, user_id, kind, bucket, storage_path)
         values ($1, $2, 'audio', 'answer-audio', $3)`,
        [answer.rows[0].id, alice, `${bob}/a.webm`],
      ),
    ).rejects.toThrow(/check constraint/);
  });
});
