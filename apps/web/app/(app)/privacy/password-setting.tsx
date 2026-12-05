"use client";

import config from "@echocv/shared/auth.json";
import Image from "next/image";
import { useEffect, useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { newPasswordError, resendCode, signIn, verifyCode } from "@/lib/auth";
import { useLocale } from "@/lib/i18n/client";
import { defineCopy } from "@/lib/i18n/locale";

const PASSWORD_CHANGED_PATH = "/privacy?password=changed";

const COPY = defineCopy({
  id: {
    title: "Kata sandi",
    lead: (email: string) =>
      `Ubah kata sandi untuk masuk dengan email. Kami kirim kode ke ${email} untuk memastikan ini Anda, lalu perangkat lain dikeluarkan.`,
    change: "Ubah kata sandi",
    newPassword: "Kata sandi baru",
    passwordHint: (min: number) => `Minimal ${min} karakter.`,
    again: "Ulangi kata sandi baru",
    show: "Tampilkan kata sandi",
    send: "Kirim kode",
    busy: "Memproses…",
    cancel: "Batal",
    codeLead: (email: string) => `Kami mengirim kode 6 angka ke ${email}. Periksa juga folder spam.`,
    code: "Kode verifikasi",
    codeHint: (minutes: number) => `Berlaku ${minutes} menit.`,
    save: "Simpan kata sandi",
    resend: "Kirim ulang kode",
    resendIn: (seconds: number) => `Kirim ulang dalam ${seconds} detik`,
    resent: "Kode baru sudah dikirim.",
    back: "Kembali",
    changed: "Kata sandi sudah diubah. Perangkat lain sudah dikeluarkan.",
  },
  en: {
    title: "Password",
    lead: (email: string) =>
      `Change the password you use to sign in with email. We send a code to ${email} to check it is you, then sign out your other devices.`,
    change: "Change password",
    newPassword: "New password",
    passwordHint: (min: number) => `At least ${min} characters.`,
    again: "Repeat the new password",
    show: "Show password",
    send: "Send the code",
    busy: "Working…",
    cancel: "Cancel",
    codeLead: (email: string) => `We sent a 6-digit code to ${email}. Check your spam folder too.`,
    code: "Verification code",
    codeHint: (minutes: number) => `Works for ${minutes} minutes.`,
    save: "Save the password",
    resend: "Send the code again",
    resendIn: (seconds: number) => `Send again in ${seconds} seconds`,
    resent: "A new code is on its way.",
    back: "Back",
    changed: "Your password has been changed. Your other devices were signed out.",
  },
});

const ENTER = "animate-in fade-in-0 duration-300 ease-out motion-reduce:animate-none";
const CHECKBOX = "size-[22px] shrink-0 cursor-pointer accent-surface-accent focus-visible:ring-3 focus-visible:ring-ring/50";

type Stage = "closed" | "password" | "code";

export function PasswordSetting({ email, remember, changed }: { email: string; remember: boolean; changed: boolean }) {
  const locale = useLocale();
  const t = COPY[locale];
  const [stage, setStage] = useState<Stage>("closed");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [visible, setVisible] = useState(false);
  const [code, setCode] = useState("");
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(changed ? t.changed : null);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  function clearMessages() {
    setError(null);
    setNotice(null);
  }

  function close() {
    clearMessages();
    setPassword("");
    setAgain("");
    setCode("");
    setVisible(false);
    setStage("closed");
  }

  function backToPassword() {
    setCode("");
    setStage("password");
  }

  async function sendCode(event: React.FormEvent) {
    event.preventDefault();
    clearMessages();
    const problem = newPasswordError(password, again, locale);
    if (problem) return setError(problem);
    setBusy(true);
    const result = await signIn({ email, password, mode: "set-password" }, PASSWORD_CHANGED_PATH, remember, fetch, locale);
    setBusy(false);
    if (!result.ok) return setError(result.message);
    setCode("");
    setWait(config.resendSeconds);
    setStage("code");
  }

  async function saveWithCode(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    clearMessages();
    const result = await verifyCode(code, fetch, locale);
    if (result.ok) {
      window.location.assign(result.next ?? PASSWORD_CHANGED_PATH);
      return;
    }
    setBusy(false);
    if (result.restart) backToPassword();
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
    if (result.restart) backToPassword();
    setError(result.message);
  }

  const messages = (
    <>
      {notice && (
        <p role="status" className={`text-body-sm text-ink-success ${ENTER}`}>
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className={`text-body-sm text-ink-danger slide-in-from-top-1 ${ENTER}`}>
          {error}
        </p>
      )}
    </>
  );

  return (
    <section className="flex flex-col gap-3 border-t border-border-default pt-6">
      <h2 className="text-h2">{t.title}</h2>
      <p className="text-body text-ink-secondary">{t.lead(email)}</p>
      {stage === "closed" && (
        <>
          {messages}
          <button
            type="button"
            onClick={() => {
              clearMessages();
              setStage("password");
            }}
            className={buttonVariants({ variant: "outline", className: "w-fit" })}
          >
            {t.change}
          </button>
        </>
      )}
      {stage === "password" && (
        <form key="password" onSubmit={sendCode} className={`flex w-full max-w-sm flex-col gap-4 slide-in-from-bottom-2 ${ENTER}`}>
          <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
          <TextField
            label={t.newPassword}
            type={visible ? "text" : "password"}
            name="new-password"
            autoComplete="new-password"
            required
            minLength={config.passwordMinLength}
            maxLength={config.passwordMaxLength}
            hint={t.passwordHint(config.passwordMinLength)}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <TextField
            label={t.again}
            type={visible ? "text" : "password"}
            name="new-password-again"
            autoComplete="new-password"
            required
            maxLength={config.passwordMaxLength}
            value={again}
            onChange={(event) => setAgain(event.target.value)}
          />
          <label className="text-body-sm flex min-h-11 cursor-pointer items-center gap-3">
            <input type="checkbox" checked={visible} onChange={(event) => setVisible(event.target.checked)} className={CHECKBOX} />
            {t.show}
          </label>
          {messages}
          <div className="flex flex-wrap items-center gap-4">
            <button type="submit" disabled={busy} className={buttonVariants()}>
              <Image src="/icons/arrow-right.svg" alt="" width={20} height={20} />
              {busy ? t.busy : t.send}
            </button>
            <button type="button" disabled={busy} onClick={close} className={buttonVariants({ variant: "link", size: "text" })}>
              {t.cancel}
            </button>
          </div>
        </form>
      )}
      {stage === "code" && (
        <form key="code" onSubmit={saveWithCode} className={`flex w-full max-w-sm flex-col gap-4 slide-in-from-right-8 ${ENTER}`}>
          <p role="status" className="text-body text-ink-secondary">
            {t.codeLead(email)}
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
          {messages}
          <button type="submit" disabled={busy} className={buttonVariants({ className: "w-full" })}>
            <Image src="/icons/arrow-right.svg" alt="" width={20} height={20} />
            {busy ? t.busy : t.save}
          </button>
          <button
            type="button"
            disabled={busy || wait > 0}
            onClick={resend}
            className={buttonVariants({ variant: "outline", className: "w-full" })}
          >
            {wait > 0 ? t.resendIn(wait) : t.resend}
          </button>
          <div className="flex flex-wrap items-center gap-4">
            <button type="button" disabled={busy} onClick={backToPassword} className={buttonVariants({ variant: "link", size: "text" })}>
              {t.back}
            </button>
            <button type="button" disabled={busy} onClick={close} className={buttonVariants({ variant: "link", size: "text" })}>
              {t.cancel}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
