import config from "@echocv/shared/auth.json";
import { cookies } from "next/headers";
import { challengeCookieOptions, reply, signInSetup } from "@/lib/db/sign-in-request";
import {
  accountState,
  CHALLENGE_COOKIE,
  clearLimit,
  createChallenge,
  dropChallenge,
  hashPassword,
  mayEmailCode,
  passwordMatches,
  storedPasswordHash,
  withinLimit,
} from "@/lib/db/sign-in";
import { sendCode } from "@/lib/db/mailer";
import { isLocale } from "@/lib/i18n/locale";
import { evaluatePassword } from "@/lib/password-strength";
import { safeNextPath } from "@/lib/supabase/proxy";
import { createClient } from "@/lib/supabase/server";
import { REMEMBER_COOKIE, rememberCookieOptions, rememberValue } from "@/lib/supabase/session-cookie";

const MODES = ["password", "sign-up", "reset"] as const;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const next = safeNextPath(typeof body?.next === "string" ? body.next : null);
  const remember = body?.remember === true;

  if (body?.provider === "google") {
    // A self-hosted server sees itself as localhost in request.url, so it is told its public address.
    const callback = new URL("/api/auth/callback", process.env.APP_ORIGIN || request.url);
    callback.searchParams.set("next", next);
    (await cookies()).set(REMEMBER_COOKIE, rememberValue(remember), rememberCookieOptions(remember));
    const supabase = await createClient(remember);
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: callback.toString(), skipBrowserRedirect: true },
    });
    if (error || !data.url) return reply(502, "google_unavailable");
    return Response.json({ url: data.url });
  }

  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const mode = body?.mode === undefined ? "password" : MODES.find((m) => m === body.mode);
  if (!mode) return reply(400, "bad_request");
  const setting = mode !== "password";
  if (email.length > 254 || !EMAIL.test(email)) return reply(400, "bad_email");
  if (!password || password.length > config.passwordMaxLength) return reply(400, "bad_password");
  if (setting && !evaluatePassword(password, email).acceptable) return reply(400, "weak_password");

  try {
    const admin = signInSetup();
    if (!admin) return reply(503, "email_not_set_up");
    const address = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
    if (!(await withinLimit(admin, `address:${address}`, config.requestsPerAddress))) return reply(429, "too_many");

    const state = await accountState(admin, email);
    if (mode === "sign-up" && state !== "none") return reply(409, "already_registered");
    if (mode !== "sign-up" && state === "none") return reply(404, "not_registered");
    if (mode === "password") {
      if (state === "no-password") return reply(409, "no_password");
      if (!(await withinLimit(admin, `password:${email}`, config.passwordTries))) return reply(429, "too_many");
      if (!(await passwordMatches(password, await storedPasswordHash(admin, email)))) return reply(401, "wrong_credentials");
      await clearLimit(admin, `password:${email}`);
    }
    if (!(await mayEmailCode(admin, email))) return reply(429, "too_many");

    const locale = isLocale(body?.locale) ? body.locale : "id";
    const { token, code } = await createChallenge(admin, {
      email,
      password_hash: setting ? await hashPassword(password) : null,
      remember,
      next_path: next,
      locale,
    });
    try {
      await sendCode(email, code, locale);
    } catch {
      await dropChallenge(admin, token);
      return reply(502, "send_failed");
    }
    (await cookies()).set(CHALLENGE_COOKIE, token, challengeCookieOptions);
    return Response.json({ sent: true });
  } catch {
    return reply(500, "failed");
  }
}
