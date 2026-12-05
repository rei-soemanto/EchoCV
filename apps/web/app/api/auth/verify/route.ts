import config from "@echocv/shared/auth.json";
import { cookies } from "next/headers";
import { CHALLENGE_COOKIE, openSession, redeemCode } from "@/lib/db/sign-in";
import { challengeCookieOptions, reply, signInSetup } from "@/lib/db/sign-in-request";
import { createClient } from "@/lib/supabase/server";
import { REMEMBER_COOKIE, rememberCookieOptions, rememberValue } from "@/lib/supabase/session-cookie";

const CODE = new RegExp(`^\\d{${config.codeLength}}$`);

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const code = typeof body?.code === "string" ? body.code.trim() : "";
  if (!CODE.test(code)) return reply(400, "bad_code");

  try {
    const admin = signInSetup();
    if (!admin) return reply(503, "email_not_set_up");
    const jar = await cookies();
    const token = jar.get(CHALLENGE_COOKIE)?.value;
    if (!token) return reply(410, "code_expired");
    const challenge = await redeemCode(admin, token, code);
    if (challenge === "wrong") return reply(401, "wrong_code");
    const clear = () => jar.set(CHALLENGE_COOKIE, "", { ...challengeCookieOptions, maxAge: 0 });
    if (challenge === "expired") {
      clear();
      return reply(410, "code_expired");
    }
    jar.set(REMEMBER_COOKIE, rememberValue(challenge.remember), rememberCookieOptions(challenge.remember));
    await openSession(admin, await createClient(challenge.remember), challenge);
    clear();
    return Response.json({ next: challenge.next_path });
  } catch {
    return reply(500, "failed");
  }
}
