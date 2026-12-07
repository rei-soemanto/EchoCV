"use client";

import { TextField } from "@/components/ui/text-field";
import { useLocale } from "@/lib/i18n/client";
import { defineCopy } from "@/lib/i18n/locale";
import { FIELD_MAX_LENGTH, normalizeField } from "@/lib/practice/role";

const COPY = defineCopy({
  id: {
    label: "Bidang atau industri",
    hint: "Ketik bidang atau industri apa pun, misalnya Keuangan atau Kesehatan. EchoCV menulis pertanyaan untuk bidang itu.",
    placeholder: "Ketik bidang, misalnya Teknologi informasi",
    invalid: "Tulis 2 sampai 60 huruf atau angka.",
    suggestions: "Saran bidang",
    options: [
      ["IT", "Teknologi informasi"],
      ["Keuangan", "Keuangan"],
      ["Pemasaran", "Pemasaran"],
      ["Kesehatan", "Kesehatan"],
      ["Pendidikan", "Pendidikan"],
      ["Perhotelan", "Perhotelan"],
      ["Manufaktur", "Manufaktur"],
    ] as [string, string][],
  },
  en: {
    label: "Field or industry",
    hint: "Type any field or industry, for example Finance or Healthcare. EchoCV writes questions for it.",
    placeholder: "Type a field, for example Information technology",
    invalid: "Write 2 to 60 letters or numbers.",
    suggestions: "Suggested fields",
    options: [
      ["IT", "Information technology"],
      ["Finance", "Finance"],
      ["Marketing", "Marketing"],
      ["Healthcare", "Healthcare"],
      ["Education", "Education"],
      ["Hospitality", "Hospitality"],
      ["Manufacturing", "Manufacturing"],
    ] as [string, string][],
  },
});

export function IndustryField({ value, onChange, error }: { value: string; onChange: (value: string) => void; error?: string | null }) {
  const t = COPY[useLocale()];
  const chosen = normalizeField(value);
  const shown = chosen === "IT" && value.trim().toLowerCase() === "it" ? t.options[0][1] : value;
  return (
    <div className="flex flex-col gap-3">
      <TextField
        label={t.label}
        name="job_field"
        placeholder={t.placeholder}
        maxLength={FIELD_MAX_LENGTH}
        hint={t.hint}
        error={error ?? (value && !chosen ? t.invalid : null)}
        value={shown}
        onChange={(event) => onChange(event.target.value)}
      />
      <div role="group" aria-label={t.suggestions} className="flex flex-wrap gap-2">
        {t.options.map(([key, label]) => {
          const active = chosen?.toLowerCase() === key.toLowerCase();
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(key)}
              className={`text-body-sm min-h-9 cursor-pointer rounded-full border-2 border-ink-primary px-3 transition-colors duration-200 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none motion-reduce:transition-none ${
                active ? "bg-surface-accent text-ink-on-accent" : "bg-surface-card hover:bg-pop-mint"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
