import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import type { Locale } from "@/lib/i18n/locale";
import { formatPlanTime, sessionsLeft, type PlanUsage, type SessionMode } from "@/lib/plans";

const COPY = {
  id: {
    title: "Pemakaian sesi",
    modes: { live: "Sesi Live", upload: "Sesi Unggah" } as Record<SessionMode, string>,
    used: (used: number, limit: number) => `${used} dari ${limit} terpakai`,
    left: (n: number) => `${n} tersisa`,
    notIncluded: "Tidak termasuk di paket ini",
    until: (date: string) => `Dihitung sampai ${date} WIB. Setiap sesi yang dimulai ikut dihitung, termasuk latihan cepat.`,
    seePlans: "Lihat paket",
  },
  en: {
    title: "Session usage",
    modes: { live: "Live sessions", upload: "Upload sessions" } as Record<SessionMode, string>,
    used: (used: number, limit: number) => `${used} of ${limit} used`,
    left: (n: number) => `${n} left`,
    notIncluded: "Not included in this plan",
    until: (date: string) => `Counted until ${date} WIB. Every session you start counts, quick practice included.`,
    seePlans: "See plans",
  },
};

const MODES: SessionMode[] = ["live", "upload"];

export function PlanUsageSummary({
  usage,
  locale,
  title = true,
  plansLink = false,
}: {
  usage: PlanUsage;
  locale: Locale;
  title?: boolean;
  plansLink?: boolean;
}) {
  const t = COPY[locale];
  return (
    <section className="flex flex-col gap-4">
      {title && <h2 className="text-h3 font-semibold">{t.title}</h2>}
      <dl className="grid gap-x-10 gap-y-5 sm:grid-cols-2">
        {MODES.map((mode) => {
          const { used, limit } = usage[mode];
          const left = sessionsLeft(usage, mode) ?? 0;
          return (
            <div key={mode} className="flex flex-col gap-2">
              <div className="text-body-sm flex flex-wrap items-baseline justify-between gap-2">
                <dt className="font-semibold">{t.modes[mode]}</dt>
                <dd className={limit > 0 && left === 0 ? "text-ink-warning" : "text-ink-secondary"}>
                  {limit > 0 ? `${t.used(Math.min(used, limit), limit)} · ${t.left(left)}` : t.notIncluded}
                </dd>
              </div>
              {limit > 0 && (
                <ProgressBar label={t.modes[mode]} value={used / limit} tone={left === 0 ? "warning" : "accent"} />
              )}
            </div>
          );
        })}
      </dl>
      <p className="text-body-sm text-ink-secondary">{t.until(formatPlanTime(usage.window_end, locale) ?? "")}</p>
      {plansLink && (
        <Link href="/plans" className={buttonVariants({ variant: "outline", className: "w-fit" })}>
          {t.seePlans}
        </Link>
      )}
    </section>
  );
}
