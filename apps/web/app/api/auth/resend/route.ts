import { cookies } from "next/headers";
import { sendCode } from "@/lib/db/mailer";
import { CHALLENGE_COOKIE, renewChallenge } from "@/lib/db/sign-in";
import { reply, signInSetup } from "@/lib/db/sign-in-request";

export async function POST() {
  try {
    const admin = signInSetup();
    if (!admin) return reply(503, "email_not_set_up");
    const token = (await cookies()).get(CHALLENGE_COOKIE)?.value;
    const renewed = token ? await renewChallenge(admin, token) : "expired";
    if (renewed === "expired") return reply(410, "code_expired");
    if (renewed === "wait") return reply(429, "too_many");
    try {
      await sendCode(renewed.email, renewed.code, renewed.locale);
    } catch {
      return reply(502, "send_failed");
    }
    return Response.json({ sent: true });
  } catch {
    return reply(500, "failed");
  }
}
