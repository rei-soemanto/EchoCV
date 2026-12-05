import { createBrowserClient, parseCookieHeader, serializeCookieHeader } from "@supabase/ssr";
import { supabasePublishableKey, supabaseUrl } from "./env";
import { REMEMBER_COOKIE, sessionCookieOptions } from "./session-cookie";

const readCookies = () => parseCookieHeader(document.cookie).map(({ name, value }) => ({ name, value: value ?? "" }));

export function createClient() {
  return createBrowserClient(supabaseUrl(), supabasePublishableKey(), {
    cookies: {
      getAll: readCookies,
      setAll(cookiesToSet) {
        const remember = readCookies().find((cookie) => cookie.name === REMEMBER_COOKIE)?.value;
        for (const { name, value, options } of cookiesToSet) {
          document.cookie = serializeCookieHeader(name, value, sessionCookieOptions(options, remember));
        }
      },
    },
  });
}
