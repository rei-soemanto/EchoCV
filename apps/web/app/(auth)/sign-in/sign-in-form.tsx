"use client";

import config from "@echocv/shared/auth.json";
import Image from "next/image";
import { useEffect, useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { MINIMUM_AGE } from "@/lib/age";
import { resendCode, signIn, verifyCode, type SignInBy } from "@/lib/auth";
import { useLocale } from "@/lib/i18n/client";
import { defineCopy } from "@/lib/i18n/locale";

const COPY = defineCopy({
  id: {
    googleFailed: "Masuk dengan Google belum berhasil. Coba lagi di peramban yang sama dengan halaman ini.",
    step: (n: number) => `Langkah ${n} dari 2`,
    title: "Masuk",
    lead: "Masukkan email dan kata sandi. Setelah itu kami kirim kode masuk ke email Anda.",
    setTitle: "Buat atau atur ulang kata sandi",
    setLead: "Untuk akun baru, lupa kata sandi, atau akun lama yang belum punya kata sandi. Kami buktikan email Anda dengan kode.",
    placeholder: "nama@email.com",
    password: "Kata sandi",
    newPassword: "Kata sandi baru",
    passwordHint: (min: number) => `Minimal ${min} karakter.`,
    again: "Ulangi kata sandi",
    mismatch: "Kedua kata sandi belum sama.",
    show: "Tampilkan kata sandi",
    remember: "Ingat saya di perangkat ini",
    rememberHint: (days: number) =>
      `Tetap masuk sampai ${days} hari tanpa kunjungan. Biarkan kosong di komputer bersama agar sesi berakhir saat peramban ditutup.`,
    next: "Lanjut",
    busy: "Memproses…",
    toSet: "Buat akun atau lupa kata sandi?",
    toSignIn: "Sudah punya kata sandi? Masuk",
    or: "atau",
    withGoogle: "Lanjutkan dengan Google",
    terms: (age: number) =>
      `Dengan melanjutkan, Anda menyetujui Syarat penggunaan dan Kebijakan privasi. Pengguna harus berusia ${age} tahun atau lebih.`,
    codeTitle: "Masukkan kode",
    codeLead: (to: string) => `Kami mengirim kode 6 angka ke ${to}. Periksa juga folder spam.`,
    code: "Kode masuk",
    codeHint: (minutes: number) => `Berlaku ${minutes} menit.`,
    verify: "Masuk",
    resend: "Kirim ulang kode",
    resendIn: (seconds: number) => `Kirim ulang dalam ${seconds} detik`,
    resent: "Kode baru sudah dikirim.",
    back: "Kembali",
  },
  en: {
    googleFailed: "Signing in with Google did not work. Try again in the same browser as this page.",
    step: (n: number) => `Step ${n} of 2`,
    title: "Sign in",
    lead: "Enter your email and password. We then email you a sign-in code.",
    setTitle: "Create or reset your password",
    setLead: "For a new account, a forgotten password, or an older account without a password. A code proves the email is yours.",
    placeholder: "name@email.com",
    password: "Password",
    newPassword: "New password",
    passwordHint: (min: number) => `At least ${min} characters.`,
    again: "Repeat the password",
    mismatch: "The two passwords do not match.",
    show: "Show password",
    remember: "Remember me on this device",
    rememberHint: (days: number) =>
      `Stay signed in until ${days} days pass without a visit. Leave it off on a shared computer so you are signed out when the browser closes.`,
    next: "Next",
    busy: "Working…",
    toSet: "Create an account or forgot your password?",
    toSignIn: "Already have a password? Sign in",
    or: "or",
    withGoogle: "Continue with Google",
    terms: (age: number) =>
      `By continuing, you agree to the Terms of use and the Privacy policy. Users must be ${age} or older.`,
    codeTitle: "Enter your code",
    codeLead: (to: string) => `We sent a 6-digit code to ${to}. Check your spam folder too.`,
    code: "Sign-in code",
    codeHint: (minutes: number) => `Works for ${minutes} minutes.`,
    verify: "Sign in",
    resend: "Send the code again",
    resendIn: (seconds: number) => `Send again in ${seconds} seconds`,
    resent: "A new code is on its way.",
    back: "Back",
  },
});

const ENTER = "animate-in fade-in-0 duration-300 ease-out motion-reduce:animate-none";
const CHECKBOX = "size-[22px] shrink-0 cursor-pointer accent-surface-accent focus-visible:ring-3 focus-visible:ring-ring/50";

type Stage = "credentials" | "code";

export function SignInForm({ next, failed }: { next: string; failed: boolean }) {
  const locale = useLocale();
  const t = COPY[locale];
  const [stage, setStage] = useState<Stage>("credentials");
  const [returned, setReturned] = useState(false);
  const [setting, setSetting] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [visible, setVisible] = useState(false);
  const [remember, setRemember] = useState(false);
  const [code, setCode] = useState("");
  const [wait, setWait] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null | undefined>(undefined);
  const shownError = error === undefined ? (failed ? t.googleFailed : null) : error;

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  function clearMessages() {
    setError(null);
    setNotice(null);
  }

  function backToCredentials() {
    clearMessages();
    setCode("");
    setReturned(true);
    setStage("credentials");
  }

  async function start(by: SignInBy) {
    setBusy(true);
    clearMessages();
    const result = await signIn(by, next, remember, fetch, locale);
    if (result.ok && result.url) {
      window.location.assign(result.url);
      return;
    }
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setCode("");
    setWait(config.resendSeconds);
    setStage("code");
  }

  function submitCredentials(event: React.FormEvent) {
    event.preventDefault();
    if (setting && password !== again) {
      setError(t.mismatch);
      return;
    }
    start({ email: email.trim(), password, mode: setting ? "set-password" : "password" });
  }

  async function submitCode(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    clearMessages();
    const result = await verifyCode(code, fetch, locale);
    if (result.ok) {
      window.location.assign(result.next ?? next);
      return;
    }
    setBusy(false);
    if (result.restart) backToCredentials();
    setError(result.message);
  }

  async function resend() {
    setBusy(true);
    clearMessages();
    const result = await resendCode(fetch, locale);
    setBusy(false);
    if (result.ok) {
      setCode("");
      setWait(config.resendSeconds);
      setNotice(t.resent);
      return;
    }
    if (result.restart) backToCredentials();
    setError(result.message);
  }

  const progress = (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2" aria-hidden="true">
        {[0, 1].map((i) => (
          <span key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-border-default">
            <span
              className={`block h-full origin-left bg-surface-accent transition-transform duration-500 ease-out motion-reduce:transition-none ${
                i === 0 || stage === "code" ? "scale-x-100" : "scale-x-0"
              }`}
            />
          </span>
        ))}
      </div>
      <p className="text-body-sm text-ink-secondary">{t.step(stage === "code" ? 2 : 1)}</p>
    </div>
  );

  const alert = shownError && (
    <p role="alert" className={`text-body-sm text-ink-danger slide-in-from-top-1 ${ENTER}`}>
      {shownError}
    </p>
  );

  return (
    <div className="flex w-full max-w-[420px] flex-col gap-6">
      {progress}
      {stage === "credentials" ? (
        <form
          key="credentials"
          onSubmit={submitCredentials}
          className={`flex flex-col gap-6 ${ENTER} ${returned ? "slide-in-from-left-8" : "slide-in-from-bottom-2"}`}
        >
          <div key={String(setting)} className={`flex flex-col gap-6 ${ENTER}`}>
            <h1 className="text-h1">{setting ? t.setTitle : t.title}</h1>
            <p className="text-body text-ink-secondary">{setting ? t.setLead : t.lead}</p>
          </div>
          <TextField
            label="Email"
            type="email"
            name="email"
            autoComplete="username"
            required
            maxLength={254}
            placeholder={t.placeholder}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <TextField
            label={setting ? t.newPassword : t.password}
            type={visible ? "text" : "password"}
            name="password"
            autoComplete={setting ? "new-password" : "current-password"}
            required
            minLength={setting ? config.passwordMinLength : undefined}
            maxLength={config.passwordMaxLength}
            hint={setting ? t.passwordHint(config.passwordMinLength) : undefined}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          {setting && (
            <div className={`slide-in-from-top-2 ${ENTER}`}>
              <TextField
                label={t.again}
                type={visible ? "text" : "password"}
                name="password-again"
                autoComplete="new-password"
                required
                maxLength={config.passwordMaxLength}
                value={again}
                onChange={(event) => setAgain(event.target.value)}
              />
            </div>
          )}
          <label className="text-body-sm flex min-h-11 cursor-pointer items-center gap-3">
            <input type="checkbox" checked={visible} onChange={(event) => setVisible(event.target.checked)} className={CHECKBOX} />
            {t.show}
          </label>
          <label className="flex min-h-11 cursor-pointer items-start gap-3">
            <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} className={CHECKBOX} />
            <span className="flex flex-col gap-1">
              <span className="text-label">{t.remember}</span>
              <span className="text-body-sm text-ink-secondary">{t.rememberHint(config.rememberDays)}</span>
            </span>
          </label>
          {alert}
          <button type="submit" disabled={busy} className={buttonVariants({ className: "w-full" })}>
            <Image src="/icons/arrow-right.svg" alt="" width={20} height={20} />
            {busy ? t.busy : t.next}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              clearMessages();
              setAgain("");
              setSetting(!setting);
            }}
            className={buttonVariants({ variant: "link", size: "text", className: "self-start whitespace-normal text-left" })}
          >
            {setting ? t.toSignIn : t.toSet}
          </button>
          <div className="flex items-center gap-4" aria-hidden="true">
            <span className="h-px flex-1 bg-border-default" />
            <span className="text-body-sm text-ink-tertiary">{t.or}</span>
            <span className="h-px flex-1 bg-border-default" />
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => start({ provider: "google" })}
            className={buttonVariants({ variant: "outline", className: "w-full" })}
          >
            {t.withGoogle}
          </button>
          <p className="text-body-sm text-ink-secondary">{t.terms(MINIMUM_AGE)}</p>
        </form>
      ) : (
        <form key="code" onSubmit={submitCode} className={`flex flex-col gap-6 slide-in-from-right-8 ${ENTER}`}>
          <h1 className="text-h1">{t.codeTitle}</h1>
          <p role="status" className="text-body text-ink-secondary">
            {t.codeLead(email.trim())}
          </p>
          <TextField
            label={t.code}
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            required
            pattern={`[0-9]{${config.codeLength}}`}
            hint={t.codeHint(config.codeMinutes)}
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, config.codeLength))}
          />
          {notice && (
            <p role="status" className={`text-body-sm text-ink-success ${ENTER}`}>
              {notice}
            </p>
          )}
          {alert}
          <button type="submit" disabled={busy} className={buttonVariants({ className: "w-full" })}>
            <Image src="/icons/arrow-right.svg" alt="" width={20} height={20} />
            {busy ? t.busy : t.verify}
          </button>
          <button type="button" disabled={busy || wait > 0} onClick={resend} className={buttonVariants({ variant: "outline", className: "w-full" })}>
            {wait > 0 ? t.resendIn(wait) : t.resend}
          </button>
          <button type="button" disabled={busy} onClick={backToCredentials} className={buttonVariants({ variant: "link", size: "text", className: "self-start" })}>
            {t.back}
          </button>
        </form>
      )}
    </div>
  );
}
