import "server-only";
import config from "@echocv/shared/auth.json";
import { createAdminClient } from "@/lib/supabase/admin";
import { mailerReady } from "./mailer";

export const challengeCookieOptions = {
  path: "/api/auth",
  httpOnly: true,
  sameSite: "strict" as const,
  secure: process.env.NODE_ENV === "production",
  maxAge: config.codeMinutes * 60 * config.codesPerEmailPerHour,
};

export function reply(status: number, code: string) {
  return Response.json({ code }, { status });
}

export function signInSetup() {
  if (!mailerReady() || !process.env.SUPABASE_SECRET_KEY) return null;
  return createAdminClient();
}
