"use client";

import Image from "next/image";
import { useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { MINIMUM_AGE } from "@/lib/age";
import { signIn } from "@/lib/auth";
import { useLocale } from "@/lib/i18n/client";
import { defineCopy } from "@/lib/i18n/locale";

const COPY = defineCopy({
  id: {
    failed: "Masuk belum berhasil. Minta tautan baru, lalu buka di peramban yang sama dengan halaman ini.",
    checkEmail: "Periksa email Anda",
    sent: (to: string) =>
      `Tautan masuk sudah dikirim ke ${to}. Buka tautan itu di peramban ini. Jika belum terlihat, periksa folder spam.`,
    change: "Ganti email atau kirim ulang",
    title: "Masuk atau daftar",
    lead: "Gunakan email Anda. Kami kirim tautan masuk, tanpa kata sandi.",
    emailHint: "Tautan masuk dikirim ke email ini.",
    placeholder: "nama@email.com",
    busy: "Memproses…",
    withEmail: "Lanjutkan dengan email",
    or: "atau",
    withGoogle: "Lanjutkan dengan Google",
    terms: (age: number) =>
      `Dengan melanjutkan, Anda menyetujui Syarat penggunaan dan Kebijakan privasi. Pengguna harus berusia ${age} tahun atau lebih.`,
  },
  en: {
    failed: "Sign-in did not work. Ask for a new link, then open it in the same browser as this page.",
    checkEmail: "Check your email",
    sent: (to: string) =>
      `We sent a sign-in link to ${to}. Open it in this browser. If you cannot see it, check your spam folder.`,
    change: "Change email or send again",
    title: "Sign in or sign up",
    lead: "Use your email. We send you a sign-in link, no password needed.",
    emailHint: "The sign-in link is sent to this email.",
    placeholder: "name@email.com",
    busy: "Working…",
    withEmail: "Continue with email",
    or: "or",
    withGoogle: "Continue with Google",
    terms: (age: number) =>
      `By continuing, you agree to the Terms of use and the Privacy policy. Users must be ${age} or older.`,
  },
});

export function SignInForm({ next, failed }: { next: string; failed: boolean }) {
  const locale = useLocale();
  const t = COPY[locale];
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null | undefined>(undefined);
  const shownError = error === undefined ? (failed ? t.failed : null) : error;

  async function start(by: { email: string } | { provider: "google" }) {
    setBusy(true);
    setError(null);
    const result = await signIn(by, next, fetch, locale);
    if (result.ok && result.url) {
      window.location.assign(result.url);
      return;
    }
    setBusy(false);
    if (!result.ok) setError(result.message);
    else if ("email" in by) setSentTo(by.email);
  }

  if (sentTo) {
    return (
      <div className="flex w-full max-w-[420px] flex-col gap-6">
        <h1 className="text-h1">{t.checkEmail}</h1>
        <p role="status" className="text-body text-ink-secondary">
          {t.sent(sentTo)}
        </p>
        <button type="button" onClick={() => setSentTo(null)} className={buttonVariants({ variant: "outline" })}>
          {t.change}
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        start({ email: email.trim() });
      }}
      className="flex w-full max-w-[420px] flex-col gap-6"
    >
      <h1 className="text-h1">{t.title}</h1>
      <p className="text-body text-ink-secondary">{t.lead}</p>
      <TextField
        label="Email"
        type="email"
        name="email"
        autoComplete="email"
        required
        maxLength={254}
        placeholder={t.placeholder}
        hint={t.emailHint}
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      {shownError && (
        <p role="alert" className="text-body-sm text-ink-danger">
          {shownError}
        </p>
      )}
      <button type="submit" disabled={busy} className={buttonVariants({ className: "w-full" })}>
        <Image src="/icons/arrow-right.svg" alt="" width={20} height={20} />
        {busy ? t.busy : t.withEmail}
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
  );
}
