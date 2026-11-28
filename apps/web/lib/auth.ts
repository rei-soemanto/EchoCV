import { ageOn, MINIMUM_AGE } from "@/lib/age";
import { defineCopy, type Locale } from "@/lib/i18n/locale";

const COPY = defineCopy({
  id: {
    offline: "Periksa koneksi internet, lalu coba lagi.",
    badEmail: "Tulis alamat email yang benar, misalnya nama@email.com.",
    tooMany: "Terlalu banyak permintaan. Tunggu beberapa menit, lalu coba lagi.",
    noGoogle: "Masuk dengan Google belum tersedia. Gunakan email dulu.",
    linkFailed: "Tautan masuk belum bisa dikirim. Coba lagi sebentar lagi.",
    badDate: "Isi tanggal lahir yang benar.",
    underAge: (age: number) =>
      `EchoCV hanya untuk pengguna berusia ${age} tahun atau lebih. Di bawah ${age} tahun, gunakan lisensi EchoCV dari sekolah Anda.`,
    underAgeShort: (age: number) => `EchoCV hanya untuk pengguna berusia ${age} tahun atau lebih.`,
    expired: "Sesi masuk Anda berakhir. Masuk lagi untuk melanjutkan.",
    consent: "Izin analisis wajib agar laporan dapat dibuat.",
    invalid: "Ada isian yang belum benar. Periksa lagi langkah sebelumnya.",
    failed: "Akun belum bisa dibuat. Coba lagi sebentar lagi.",
  },
  en: {
    offline: "Check your internet connection, then try again.",
    badEmail: "Enter a valid email address, for example name@email.com.",
    tooMany: "Too many requests. Wait a few minutes, then try again.",
    noGoogle: "Signing in with Google is not available yet. Use your email for now.",
    linkFailed: "The sign-in link could not be sent. Try again in a moment.",
    badDate: "Enter a valid date of birth.",
    underAge: (age: number) =>
      `EchoCV is only for users aged ${age} or older. If you are under ${age}, use an EchoCV licence from your school.`,
    underAgeShort: (age: number) => `EchoCV is only for users aged ${age} or older.`,
    expired: "Your sign-in has expired. Sign in again to continue.",
    consent: "Analysis consent is required to build your reports.",
    invalid: "Some answers are not valid yet. Check the previous steps.",
    failed: "Your account could not be created. Try again in a moment.",
  },
});

export const SIGN_IN_PATH = "/sign-in";
export const SIGN_UP_PATH = "/sign-up";

export function afterSignIn(next: string) {
  return `${SIGN_UP_PATH}?${new URLSearchParams({ next })}`;
}

export type SignInResult = { ok: true; url?: string } | { ok: false; message: string };

export async function signIn(
  by: { email: string } | { provider: "google" },
  next: string,
  fetcher: typeof fetch = fetch,
  locale: Locale = "id",
): Promise<SignInResult> {
  const t = COPY[locale];
  const res = await fetcher("/api/auth/sign-in", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...by, next: afterSignIn(next) }),
  }).catch(() => null);
  if (!res) return { ok: false, message: t.offline };
  if (res.ok) {
    const body = (await res.json().catch(() => null)) as { url?: string } | null;
    return { ok: true, url: body?.url };
  }
  if (res.status === 400) return { ok: false, message: t.badEmail };
  if (res.status === 429) return { ok: false, message: t.tooMany };
  return { ok: false, message: "provider" in by ? t.noGoogle : t.linkFailed };
}

export async function signOut(fetcher: typeof fetch = fetch): Promise<boolean> {
  const res = await fetcher("/api/auth/sign-out", { method: "POST" }).catch(() => null);
  return Boolean(res?.ok);
}

export function birthDateError(value: string, today: Date = new Date(), locale: Locale = "id"): string | null {
  const t = COPY[locale];
  const real = /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);
  if (!real || value > today.toISOString().slice(0, 10)) {
    return t.badDate;
  }
  return ageOn(value, today) < MINIMUM_AGE ? t.underAge(MINIMUM_AGE) : null;
}

export type ProfileForm = {
  full_name: string;
  date_of_birth: string;
  status: string;
  job_field: string;
  preferred_language: string;
  consents: { analysis: boolean; model_training: boolean; hr_rater_sharing: boolean };
};

export async function saveProfile(
  form: ProfileForm,
  fetcher: typeof fetch = fetch,
  locale: Locale = "id",
): Promise<string | null> {
  const t = COPY[locale];
  const res = await fetcher("/api/profile", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(form),
  }).catch(() => null);
  if (!res) return t.offline;
  if (res.ok || res.status === 409) return null;
  if (res.status === 401) return t.expired;
  const body = (await res.json().catch(() => null)) as { code?: string } | null;
  if (body?.code === "under_age") {
    return t.underAgeShort(MINIMUM_AGE);
  }
  if (body?.code === "consent_required") return t.consent;
  return res.status === 400 ? t.invalid : t.failed;
}
