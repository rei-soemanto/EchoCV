import "server-only";
import { cookies, headers } from "next/headers";
import { cache } from "react";

import { currentProfile } from "@/lib/db/current-profile";
import { isLocale, LOCALE_COOKIE, localeFromHeader, type Locale } from "@/lib/i18n/locale";

export const getLocale = cache(async (): Promise<Locale> => {
  const account = await currentProfile();
  if (account?.language) return account.language;
  const chosen = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(chosen)) return chosen;
  return localeFromHeader((await headers()).get("accept-language"));
});
