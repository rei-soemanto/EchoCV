import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";

import { SIGN_IN_PATH, SIGN_UP_PATH } from "@/lib/auth";
import { isLocale, type Locale } from "@/lib/i18n/locale";
import { createClient } from "@/lib/supabase/server";

export const currentProfile = cache(async () => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("full_name, preferred_language")
    .eq("id", auth.user.id)
    .maybeSingle();
  if (error) throw new Error("Could not load the profile.");
  const language: Locale | null = isLocale(profile?.preferred_language) ? profile.preferred_language : null;
  return { email: auth.user.email ?? "", fullName: (profile?.full_name as string | undefined) ?? null, language };
});

export async function requireProfile() {
  const account = await currentProfile();
  if (!account) redirect(SIGN_IN_PATH);
  if (!account.fullName) redirect(SIGN_UP_PATH);
  return { email: account.email, fullName: account.fullName };
}
