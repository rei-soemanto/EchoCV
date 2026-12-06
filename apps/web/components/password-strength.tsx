"use client";

import { Check, Circle } from "lucide-react";
import { useMemo } from "react";

import { useLocale } from "@/lib/i18n/client";
import { defineCopy } from "@/lib/i18n/locale";
import { evaluatePassword, formatCrackTime, type RuleId, type Strength } from "@/lib/password-strength";
import config from "@echocv/shared/auth.json";

const COPY = defineCopy({
  id: {
    title: "Kekuatan kata sandi",
    empty: "Mulai mengetik untuk melihat kekuatannya.",
    levels: { very_weak: "Sangat lemah", weak: "Lemah", fair: "Cukup", hard: "Sulit ditebak", very_hard: "Sangat sulit ditebak" } as Record<Strength, string>,
    time: (value: string) => `Perkiraan waktu untuk membobolnya: ${value}`,
    note: "Perkiraan kasar dengan penyerang yang mencoba 10 miliar tebakan per detik.",
    minimum: "Syarat: semua poin terpenuhi dan tingkat Sulit ditebak atau lebih.",
    rules: {
      length: (min: number) => `Minimal ${min} karakter`,
      lower: () => "Satu huruf kecil",
      upper: () => "Satu huruf besar",
      number: () => "Satu angka",
      symbol: () => "Satu simbol, misalnya ! # $ %",
      guessable: () => "Bukan kata umum, urutan, atau bagian dari email",
    } as Record<RuleId, (min: number) => string>,
    met: "terpenuhi",
    missing: "belum terpenuhi",
  },
  en: {
    title: "Password strength",
    empty: "Start typing to see how strong it is.",
    levels: { very_weak: "Very weak", weak: "Weak", fair: "Fair", hard: "Hard to guess", very_hard: "Very hard to guess" } as Record<Strength, string>,
    time: (value: string) => `Estimated time to crack: ${value}`,
    note: "A rough estimate for an attacker who tries 10 billion guesses per second.",
    minimum: "Required: every point met and the Hard to guess level or higher.",
    rules: {
      length: (min: number) => `At least ${min} characters`,
      lower: () => "One lowercase letter",
      upper: () => "One uppercase letter",
      number: () => "One number",
      symbol: () => "One symbol, such as ! # $ %",
      guessable: () => "Not a common word, a sequence or part of your email",
    } as Record<RuleId, (min: number) => string>,
    met: "met",
    missing: "not met",
  },
});

const SEGMENTS = 4;
const FILL: Record<Strength, string> = {
  very_weak: "bg-ink-danger",
  weak: "bg-pop-coral",
  fair: "bg-warning-fill",
  hard: "bg-success-fill",
  very_hard: "bg-surface-accent",
};

export function PasswordStrength({ password, email = "" }: { password: string; email?: string }) {
  const locale = useLocale();
  const t = COPY[locale];
  const report = useMemo(() => evaluatePassword(password, email), [password, email]);
  const filled = password ? Math.min(report.score, SEGMENTS) : 0;

  return (
    <div className="flex flex-col gap-3 rounded-[5px] border-2 border-ink-primary bg-surface-card p-4" data-testid="password-strength">
      <div className="flex items-center justify-between gap-3">
        <p className="text-label">{t.title}</p>
        <p role="status" aria-live="polite" className="text-label">
          {password ? t.levels[report.strength] : ""}
        </p>
      </div>
      <div className="flex gap-1.5" aria-hidden="true">
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <span
            key={i}
            className={`h-2 flex-1 rounded-full transition-colors duration-300 motion-reduce:transition-none ${i < filled ? FILL[report.strength] : "bg-border-default"}`}
          />
        ))}
      </div>
      <p className="text-body-sm text-ink-secondary">
        {password ? t.time(formatCrackTime(report.seconds, locale)) : t.empty}
      </p>
      <ul className="flex flex-col gap-1.5">
        {report.rules.map((rule) => {
          const done = Boolean(password) && rule.ok;
          return (
            <li key={rule.id} className={`text-body-sm flex items-center gap-2 ${done ? "text-ink-success" : "text-ink-secondary"}`}>
              {done ? <Check className="size-4 shrink-0" aria-hidden="true" /> : <Circle className="size-4 shrink-0" aria-hidden="true" />}
              <span>{t.rules[rule.id](config.passwordMinLength)}</span>
              <span className="sr-only">{done ? t.met : t.missing}</span>
            </li>
          );
        })}
      </ul>
      <p className="text-caption text-ink-tertiary">{t.minimum}</p>
      <p className="text-caption text-ink-tertiary">{t.note}</p>
    </div>
  );
}
