"use client";

import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";

import { useLocale, useSetLocale } from "@/lib/i18n/client";
import { defineCopy, isLocale, type Locale } from "@/lib/i18n/locale";

const LANGUAGES: [Locale, string][] = [
  ["id", "Bahasa Indonesia"],
  ["en", "English"],
];

const COPY = defineCopy({
  id: {
    title: "Bahasa",
    label: "Bahasa tampilan dan wawancara",
    hint: "Dipakai untuk tampilan EchoCV dan sebagai bahasa awal sesi latihan baru. Sesi yang sudah dibuat tetap memakai bahasanya sendiri.",
    saving: "Menyimpan…",
    saved: "Tersimpan.",
    failed: "Bahasa belum tersimpan. Periksa koneksi internet, lalu coba lagi.",
  },
  en: {
    title: "Language",
    label: "Interface and interview language",
    hint: "Used for EchoCV's interface and as the starting language of new practice sessions. Sessions you already created keep their own language.",
    saving: "Saving…",
    saved: "Saved.",
    failed: "Your language was not saved. Check your internet connection, then try again.",
  },
});

export function LanguageSetting() {
  const id = useId();
  const locale = useLocale();
  const setLocale = useSetLocale();
  const router = useRouter();
  const [saving, startSaving] = useTransition();
  const [note, setNote] = useState<{ ok: boolean; locale: Locale } | null>(null);
  const t = COPY[locale];

  function change(value: string) {
    if (!isLocale(value) || value === locale) return;
    const previous = locale;
    setNote(null);
    setLocale(value);
    startSaving(async () => {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ preferred_language: value }),
      }).catch(() => null);
      if (!res?.ok) {
        setLocale(previous);
        setNote({ ok: false, locale: previous });
        return;
      }
      setNote({ ok: true, locale: value });
      router.refresh();
    });
  }

  const message = note && (note.ok ? COPY[note.locale].saved : COPY[note.locale].failed);

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-h2">{t.title}</h2>
      <div className="flex w-full max-w-sm flex-col gap-2">
        <label htmlFor={id} className="text-label">
          {t.label}
        </label>
        <div className="relative">
          <select
            id={id}
            value={locale}
            disabled={saving}
            aria-describedby={`${id}-note`}
            onChange={(event) => change(event.target.value)}
            className="text-body min-h-11 w-full cursor-pointer appearance-none rounded-[2px] border-b border-border-strong bg-surface-card pr-10 pl-3 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-wait disabled:opacity-60"
          >
            {LANGUAGES.map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2 text-ink-secondary"
          />
        </div>
        <p id={`${id}-note`} className="text-body-sm text-ink-secondary">
          {t.hint}
        </p>
      </div>
      {(saving || message) && (
        <p
          role={note && !note.ok ? "alert" : "status"}
          className={`text-body-sm ${note && !note.ok ? "text-ink-danger" : saving ? "text-ink-secondary" : "text-ink-success"}`}
        >
          {saving ? t.saving : message}
        </p>
      )}
    </section>
  );
}
