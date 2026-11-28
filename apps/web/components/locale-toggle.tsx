"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { useLocale, useSetLocale } from "@/lib/i18n/client";
import { LOCALES, type Locale } from "@/lib/i18n/locale";

const NAMES: Record<Locale, string> = { id: "Bahasa Indonesia", en: "English" };

export function LocaleToggle({
  saveToProfile = false,
  inverse = false,
  className = "",
}: {
  saveToProfile?: boolean;
  inverse?: boolean;
  className?: string;
}) {
  const locale = useLocale();
  const setLocale = useSetLocale();
  const router = useRouter();
  const [busy, startTransition] = useTransition();

  function choose(next: Locale) {
    if (next === locale) return;
    setLocale(next);
    startTransition(async () => {
      if (saveToProfile) {
        await fetch("/api/profile", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ preferred_language: next }),
        }).catch(() => null);
      }
      router.refresh();
    });
  }

  return (
    <div
      role="group"
      aria-label={locale === "en" ? "Interface language" : "Bahasa tampilan"}
      aria-busy={busy}
      className={`flex items-center gap-1 text-body-sm ${className}`}
    >
      {LOCALES.map((option, i) => (
        <span key={option} className="flex items-center gap-1">
          {i > 0 && <span className={inverse ? "opacity-60" : "text-ink-tertiary"}>/</span>}
          <button
            type="button"
            onClick={() => choose(option)}
            aria-pressed={option === locale}
            title={NAMES[option]}
            className={`min-h-11 rounded-xs px-1 uppercase ${
              option === locale
                ? `font-semibold underline underline-offset-4 ${inverse ? "" : "text-ink-primary"}`
                : inverse
                  ? "opacity-75 hover:opacity-100"
                  : "text-ink-secondary hover:text-ink-primary"
            }`}
          >
            {option}
          </button>
        </span>
      ))}
    </div>
  );
}
