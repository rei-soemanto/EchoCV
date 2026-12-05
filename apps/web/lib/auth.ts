import authConfig from "@echocv/shared/auth.json";

import { ageOn, MINIMUM_AGE } from "@/lib/age";
import { defineCopy, type Locale } from "@/lib/i18n/locale";

const COPY = defineCopy({
  id: {
    offline: "Periksa koneksi internet, lalu coba lagi.",
    badEmail: "Tulis alamat email yang benar, misalnya nama@email.com.",
    tooMany: "Terlalu banyak permintaan. Tunggu beberapa menit, lalu coba lagi.",
    noGoogle: "Masuk dengan Google belum tersedia. Gunakan email dulu.",
    badPassword: "Kata sandi harus 8 sampai 128 karakter.",
    mismatch: "Kedua kata sandi belum sama.",
    wrongCredentials: "Email atau kata sandi salah. Belum punya kata sandi? Buat atau atur ulang di bawah.",
    notSetUp: "Pengiriman kode lewat email belum disiapkan di server ini.",
    sendFailed: "Kode belum bisa dikirim. Coba lagi sebentar lagi.",
    wrongCode: "Kode itu salah. Periksa email Anda, lalu coba lagi.",
    badCode: "Tulis 6 angka dari email Anda.",
    codeExpired: "Kode sudah tidak berlaku. Mulai lagi untuk meminta kode baru.",
    signInFailed: "Masuk belum berhasil. Coba lagi sebentar lagi.",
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
    badPassword: "The password needs 8 to 128 characters.",
    mismatch: "The two passwords do not match.",
    wrongCredentials: "Wrong email or password. No password yet? Create or reset it below.",
    notSetUp: "Emailing codes is not set up on this server yet.",
    sendFailed: "The code could not be sent. Try again in a moment.",
    wrongCode: "That code is wrong. Check your email, then try again.",
    badCode: "Enter the 6 digits from your email.",
    codeExpired: "The code no longer works. Start again to ask for a new one.",
    signInFailed: "Signing in did not work. Try again in a moment.",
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

export type AuthResult = { ok: true; url?: string; next?: string } | { ok: false; message: string; restart?: boolean };

export type SignInBy = { provider: "google" } | { email: string; password: string; mode: "password" | "set-password" };

const PROBLEMS = {
  bad_email: "badEmail",
  bad_password: "badPassword",
  wrong_credentials: "wrongCredentials",
  too_many: "tooMany",
  email_not_set_up: "notSetUp",
  send_failed: "sendFailed",
  wrong_code: "wrongCode",
  bad_code: "badCode",
  code_expired: "codeExpired",
  google_unavailable: "noGoogle",
} as const;

async function postAuth(path: string, body: object, fetcher: typeof fetch, locale: Locale): Promise<AuthResult> {
  const t = COPY[locale];
  const res = await fetcher(`/api/auth/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (!res) return { ok: false, message: t.offline };
  const answer = (await res.json().catch(() => null)) as { url?: string; next?: string; code?: string } | null;
  if (res.ok) return { ok: true, url: answer?.url, next: answer?.next };
  const problem = PROBLEMS[answer?.code as keyof typeof PROBLEMS] ?? "signInFailed";
  return { ok: false, message: t[problem], ...(answer?.code === "code_expired" ? { restart: true } : {}) };
}

export function signIn(
  by: SignInBy,
  next: string,
  remember: boolean,
  fetcher: typeof fetch = fetch,
  locale: Locale = "id",
) {
  return postAuth("sign-in", { ...by, remember, locale, next: afterSignIn(next) }, fetcher, locale);
}

export function newPasswordError(password: string, again: string, locale: Locale = "id"): string | null {
  const t = COPY[locale];
  if (password.length < authConfig.passwordMinLength || password.length > authConfig.passwordMaxLength) return t.badPassword;
  return password === again ? null : t.mismatch;
}

export function verifyCode(code: string, fetcher: typeof fetch = fetch, locale: Locale = "id") {
  return postAuth("verify", { code }, fetcher, locale);
}

export function resendCode(fetcher: typeof fetch = fetch, locale: Locale = "id") {
  return postAuth("resend", {}, fetcher, locale);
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
