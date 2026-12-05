import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SIGN_IN_PATH, SIGN_UP_PATH } from "@/lib/auth";
import { supabasePublishableKey, supabaseUrl } from "./env";
import { REMEMBER_COOKIE, sessionCookieOptions } from "./session-cookie";

export const PROTECTED_PATHS = [
  "/dashboard",
  "/history",
  "/progress",
  "/practice",
  "/upload",
  "/report",
  "/plans",
  "/privacy",
  SIGN_UP_PATH,
];

export function isProtected(pathname: string): boolean {
  return PROTECTED_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

export function safeNextPath(next: string | null): string {
  return next && /^\/(?![/\\])[^\u0000-\u001f]*$/.test(next) ? next : "/dashboard";
}

export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl(), supabasePublishableKey(), {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        const remember = request.cookies.get(REMEMBER_COOKIE)?.value;
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, sessionCookieOptions(options, remember));
        }
      },
    },
  });

  const { data } = await supabase.auth.getClaims();

  if (!data?.claims && isProtected(request.nextUrl.pathname)) {
    const signIn = request.nextUrl.clone();
    signIn.pathname = SIGN_IN_PATH;
    signIn.search = "";
    signIn.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
    const redirect = NextResponse.redirect(signIn);
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  }

  return response;
}
