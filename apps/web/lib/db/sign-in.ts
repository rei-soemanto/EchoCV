import "server-only";
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import config from "@echocv/shared/auth.json";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Locale } from "@/lib/i18n/locale";

const KEY_BYTES = 32;
const SCRYPT = { N: 16_384, r: 8, p: 5 };
const DAY_SECONDS = 86_400;
const WINDOW_SECONDS = config.limitWindowMinutes * 60;

export const CHALLENGE_COOKIE = "echocv-challenge";

export type Challenge = {
  id: string;
  email: string;
  code_hash: string;
  password_hash: string | null;
  remember: boolean;
  next_path: string;
  locale: Locale;
  sent_at: string;
  expires_at: string;
};

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const secondsAgo = (seconds: number) => new Date(Date.now() - seconds * 1000).toISOString();
const codeExpiry = () => new Date(Date.now() + config.codeMinutes * 60_000).toISOString();
const newCode = () => String(randomInt(0, 10 ** config.codeLength)).padStart(config.codeLength, "0");

function same(a: Buffer, b: Buffer) {
  return a.length === b.length && timingSafeEqual(a, b);
}

function check<T extends { error: { message: string } | null }>(result: T): T {
  if (result.error) throw new Error(`Sign-in storage failed: ${result.error.message}`);
  return result;
}

function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, KEY_BYTES, SCRYPT, (error, key) => (error ? reject(error) : resolve(key)));
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return `scrypt$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function passwordMatches(password: string, stored: string | undefined): Promise<boolean> {
  const [, salt = "", key = ""] = (stored ?? "").split("$");
  const derived = await derive(password, Buffer.from(salt, "base64"));
  return Boolean(stored) && same(derived, Buffer.from(key, "base64"));
}

export async function storedPasswordHash(db: SupabaseClient, email: string): Promise<string | undefined> {
  const { data } = check(await db.from("password_credentials").select("password_hash").eq("email", email).maybeSingle());
  return (data as { password_hash: string } | null)?.password_hash;
}

export type AccountState = "password" | "no-password" | "none";

export async function accountState(db: SupabaseClient, email: string): Promise<AccountState> {
  if (await storedPasswordHash(db, email)) return "password";
  const { error } = await db.auth.admin.generateLink({ type: "recovery", email });
  if (!error) return "no-password";
  if (error.status === 404 || (error as { code?: string }).code === "user_not_found") return "none";
  throw new Error(`Account lookup failed: ${error.message}`);
}

export async function withinLimit(db: SupabaseClient, key: string, max: number, windowSeconds = WINDOW_SECONDS) {
  const bucket = sha256(key);
  const since = secondsAgo(windowSeconds);
  check(await db.from("auth_attempts").delete().lt("created_at", secondsAgo(DAY_SECONDS)));
  check(await db.from("auth_attempts").insert({ bucket }));
  const { count } = check(
    await db.from("auth_attempts").select("id", { count: "exact", head: true }).eq("bucket", bucket).gte("created_at", since),
  );
  return (count ?? max + 1) <= max;
}

export async function clearLimit(db: SupabaseClient, key: string) {
  check(await db.from("auth_attempts").delete().eq("bucket", sha256(key)));
}

export const mayEmailCode = (db: SupabaseClient, email: string) =>
  withinLimit(db, `send:${email}`, config.codesPerEmailPerHour, 3600);

export async function createChallenge(
  db: SupabaseClient,
  details: Pick<Challenge, "email" | "password_hash" | "remember" | "next_path" | "locale">,
) {
  const token = randomBytes(32).toString("base64url");
  const code = newCode();
  check(await db.from("sign_in_challenges").delete().lt("expires_at", new Date().toISOString()));
  check(
    await db.from("sign_in_challenges").insert({
      ...details,
      id: sha256(token),
      code_hash: sha256(`${token}:${code}`),
      sent_at: new Date().toISOString(),
      expires_at: codeExpiry(),
    }),
  );
  return { token, code };
}

export async function dropChallenge(db: SupabaseClient, token: string) {
  check(await db.from("sign_in_challenges").delete().eq("id", sha256(token)));
}

async function liveChallenge(db: SupabaseClient, token: string) {
  const { data } = check(
    await db.from("sign_in_challenges").select("*").eq("id", sha256(token)).gt("expires_at", new Date().toISOString()).maybeSingle(),
  );
  return data as Challenge | null;
}

export async function renewChallenge(db: SupabaseClient, token: string) {
  const current = await liveChallenge(db, token);
  if (!current) return "expired" as const;
  if (Date.parse(current.sent_at) > Date.now() - config.resendSeconds * 1000) return "wait" as const;
  if (!(await mayEmailCode(db, current.email))) return "wait" as const;
  const code = newCode();
  const { data } = check(
    await db
      .from("sign_in_challenges")
      .update({ code_hash: sha256(`${token}:${code}`), sent_at: new Date().toISOString(), expires_at: codeExpiry() })
      .eq("id", current.id)
      .eq("sent_at", current.sent_at)
      .select("id"),
  );
  return (data as unknown[] | null)?.length ? { email: current.email, locale: current.locale, code } : ("wait" as const);
}

export async function redeemCode(db: SupabaseClient, token: string, code: string): Promise<Challenge | "wrong" | "expired"> {
  const current = await liveChallenge(db, token);
  if (!current) return "expired";
  if (!(await withinLimit(db, `code:${current.id}`, config.codeAttempts, DAY_SECONDS))) {
    await dropChallenge(db, token);
    return "expired";
  }
  const given = sha256(`${token}:${code}`);
  if (!same(Buffer.from(given), Buffer.from(current.code_hash))) return "wrong";
  const { data } = check(await db.from("sign_in_challenges").delete().eq("id", current.id).eq("code_hash", given).select("id"));
  return (data as unknown[] | null)?.length ? current : "expired";
}

export async function openSession(admin: SupabaseClient, session: SupabaseClient, challenge: Challenge) {
  const newLink = async () => {
    const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email: challenge.email });
    if (error || !data.user) throw new Error("Could not start the session.");
    return data;
  };
  let link = await newLink();
  if (challenge.password_hash) {
    const userId = link.user.id;
    const unused = `${randomBytes(32).toString("base64url")}aA1!`;
    check(await admin.auth.admin.updateUserById(userId, { password: unused }));
    check(
      await admin
        .from("password_credentials")
        .upsert({ email: challenge.email, user_id: userId, password_hash: challenge.password_hash, updated_at: new Date().toISOString() }),
    );
    link = await newLink();
  }
  check(await session.auth.verifyOtp({ type: link.properties.verification_type, token_hash: link.properties.hashed_token }));
  if (challenge.password_hash) check(await session.auth.signOut({ scope: "others" }));
}
