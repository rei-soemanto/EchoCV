import authConfig from "@echocv/shared/auth.json";

import { ageOn, MINIMUM_AGE } from "@/lib/age";
import { evaluatePassword } from "@/lib/password-strength";
import { defineCopy, type Locale } from "@/lib/i18n/locale";
import { clearLocalVideos } from "@/lib/practice/local-video";

const COPY = defineCopy({
  id: {
    offline: "Periksa koneksi internet, lalu coba lagi.",
    badEmail: "Tulis alamat email yang benar, misalnya nama@email.com.",
    tooMany: "Terlalu banyak permintaan. Tunggu beberapa menit, lalu coba lagi.",
    noGoogle: "Masuk dengan Google belum tersedia. Gunakan email dulu.",
    badPassword: "Kata sandi harus 10 sampai 128 karakter.",
    weakPassword: "Kata sandi belum cukup kuat. Penuhi semua syarat dan capai tingkat Sulit.",
    notRegistered: "Email ini belum terdaftar. Pilih Daftar untuk membuat akun baru.",
    alreadyRegistered: "Email ini sudah terdaftar. Pilih Masuk, atau atur ulang kata sandi jika lupa.",
    noPassword: "Akun ini belum punya kata sandi, misalnya karena dibuat lewat Google. Masuk dengan Google atau pilih Lupa kata sandi.",
    badRequest: "Permintaan tidak dikenali. Muat ulang halaman, lalu coba lagi.",
    mismatch: "Kedua kata sandi belum sama.",
    wrongCredentials: "Kata sandi salah. Periksa lagi, atau pilih Lupa kata sandi.",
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
    badPassword: "The password needs 10 to 128 characters.",
    weakPassword: "That password is not strong enough. Meet every requirement and reach the Hard level.",
    notRegistered: "This email is not registered. Choose Sign up to create a new account.",
    alreadyRegistered: "This email is already registered. Choose Sign in, or reset the password if you forgot it.",
    noPassword: "This account has no password yet, for example because it was made with Google. Sign in with Google or choose Forgot password.",
    badRequest: "That request was not understood. Reload the page, then try again.",
    mismatch: "The two passwords do not match.",
    wrongCredentials: "Wrong password. Check it again, or choose Forgot password.",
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

export type AuthResult =
  | { ok: true; url?: string; next?: string }
  | { ok: false; message: string; restart?: boolean; code?: string };

export type PasswordMode = "password" | "sign-up" | "reset";
export type SignInBy = { provider: "google" } | { email: string; password: string; mode: PasswordMode };

const PROBLEMS = {
  bad_email: "badEmail",
  bad_password: "badPassword",
  weak_password: "weakPassword",
  not_registered: "notRegistered",
  already_registered: "alreadyRegistered",
  no_password: "noPassword",
  bad_request: "badRequest",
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
  return { ok: false, message: t[problem], code: answer?.code, ...(answer?.code === "code_expired" ? { restart: true } : {}) };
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

export function newPasswordError(password: string, again: string, locale: Locale = "id", email = ""): string | null {
  const t = COPY[locale];
  if (password.length > authConfig.passwordMaxLength) return t.badPassword;
  if (!evaluatePassword(password, email).acceptable) return t.weakPassword;
  return password === again ? null : t.mismatch;
}

export function verifyCode(code: string, fetcher: typeof fetch = fetch, locale: Locale = "id") {
  return postAuth("verify", { code }, fetcher, locale);
}

export function resendCode(fetcher: typeof fetch = fetch, locale: Locale = "id") {
  return postAuth("resend", {}, fetcher, locale);
}

export async function signOut(
  fetcher: typeof fetch = fetch,
  clearVideos: () => Promise<void> = clearLocalVideos,
): Promise<boolean> {
  const res = await fetcher("/api/auth/sign-out", { method: "POST" }).catch(() => null);
  if (!res?.ok) return false;
  await clearVideos();
  return true;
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
