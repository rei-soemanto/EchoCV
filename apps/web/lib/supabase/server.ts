import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabasePublishableKey, supabaseUrl } from "./env";
import { REMEMBER_COOKIE, rememberValue, sessionCookieOptions } from "./session-cookie";

export async function createClient(remember?: boolean) {
  const cookieStore = await cookies();

  return createServerClient(supabaseUrl(), supabasePublishableKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          const preference = remember === undefined ? cookieStore.get(REMEMBER_COOKIE)?.value : rememberValue(remember);
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, sessionCookieOptions(options, preference));
          }
        } catch {
          return;
        }
      },
    },
  });
}
