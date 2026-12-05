import config from "@echocv/shared/auth.json";

export const REMEMBER_COOKIE = "echocv-remember";
export const REMEMBER_SECONDS = config.rememberDays * 86_400;
const PREFERENCE_SECONDS = 400 * 86_400;

export function rememberValue(remember: boolean) {
  return remember ? "1" : "0";
}

export function rememberCookieOptions(remember: boolean) {
  return { path: "/", sameSite: "lax" as const, ...(remember ? { maxAge: PREFERENCE_SECONDS } : {}) };
}

export function sessionCookieOptions<T extends { maxAge?: number; expires?: Date }>(options: T, remember: string | undefined): T {
  if (remember === undefined || options.maxAge === 0) return options;
  const kept = { ...options };
  delete kept.maxAge;
  delete kept.expires;
  return remember === "1" ? { ...kept, maxAge: REMEMBER_SECONDS } : kept;
}
