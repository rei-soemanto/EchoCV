import { ChevronDown } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { Locale } from "@/lib/i18n/locale";
import { wordsToAvoidTips } from "@/lib/scoring/words-to-avoid";

const COPY = {
  id: {
    title: "Kata yang sebaiknya dihindari saat wawancara",
    note: "Kata dan ungkapan ini menurunkan skor relevansi bila terdengar di jawaban. Buka daftar ini untuk melihat kiat penggantinya.",
    heard: "Terdengar di jawaban Anda",
  },
  en: {
    title: "Words to avoid in an interview",
    note: "These words and phrases lower the relevance score when they are heard in an answer. Open the list to see what to say instead.",
    heard: "Heard in your answers",
  },
};

export function WordsToAvoidTips({ locale, heard = [] }: { locale: Locale; heard?: string[] }) {
  const t = COPY[locale];
  return (
    <details className="group flex flex-col border-t border-border-default pt-4" open={heard.length > 0}>
      <summary className="flex min-h-11 cursor-pointer flex-col justify-center gap-1 rounded-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
        <span className="text-h3 flex items-center justify-between gap-4">
          {t.title}
          <ChevronDown aria-hidden="true" className="size-5 shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
        </span>
        <span className="text-body-sm text-ink-secondary">{t.note}</span>
      </summary>
      <ul className="mt-4 grid gap-x-10 gap-y-4 md:grid-cols-2">
        {wordsToAvoidTips(locale).map((item) => (
          <li key={item.key} className="flex flex-col gap-1 border-l-2 border-border-strong pl-4">
            <p className="text-body-sm flex flex-wrap items-center gap-2 font-semibold">
              {item.label}
              {heard.includes(item.key) && <Badge tone="warning">{t.heard}</Badge>}
            </p>
            <p className="text-body-sm text-ink-secondary">{item.tip}</p>
          </li>
        ))}
      </ul>
    </details>
  );
}
