"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { PlanCards } from "@/components/plan-cards";
import { PlanUsageSummary } from "@/components/plan-usage";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { useLocale } from "@/lib/i18n/client";
import { defineCopy } from "@/lib/i18n/locale";
import {
  fetchCurrentPlan,
  fetchPlans,
  flashLocked,
  formatPlanDate,
  formatPlanTime,
  institutionNote,
  localizePlans,
  planName,
  type ActivePlan,
  type Plan,
} from "@/lib/plans";

const COPY = defineCopy({
  id: {
    title: "Paket",
    lead: "Mulai gratis. Beli paket hanya saat Anda memang punya wawancara dalam waktu dekat.",
    active: (name: string) => `Paket aktif: ${name}`,
    until: (date: string) => `Aktif sampai ${date} WIB. `,
    sandbox: "Pembayaran memakai Midtrans sandbox. Tidak ada uang sungguhan yang ditarik.",
    yours: (name: string) => `Paket Anda: ${name}`,
    current: "Paket Anda saat ini",
    basic: "Paket dasar",
    renew: (name: string) => `Perpanjang ${name}`,
    upgrade: (name: string) => `Naik ke ${name}`,
    campus: "Kampus dan institusi",
    details: "Lihat status paket dan riwayat pembayaran",
    locked: (date: string) => `Tersedia setelah ${date}`,
    lockedNote: "Flash Pass bisa dibeli setelah paket Live atau Pro Anda berakhir.",
    upgradeNote:
      "Paket yang lebih tinggi langsung aktif setelah pembayaran dengan kuota baru, dan sisa paket sekarang berhenti. Paket yang sama atau lebih rendah dimulai setelah paket sekarang berakhir.",
  },
  en: {
    title: "Plans",
    lead: "Start for free. Buy a plan only when you really have an interview coming up.",
    active: (name: string) => `Active plan: ${name}`,
    until: (date: string) => `Active until ${date} WIB. `,
    sandbox: "Payments use the Midtrans sandbox. No real money is taken.",
    yours: (name: string) => `Your plan: ${name}`,
    current: "Your current plan",
    basic: "Basic plan",
    renew: (name: string) => `Renew ${name}`,
    upgrade: (name: string) => `Move up to ${name}`,
    campus: "Campuses and institutions",
    details: "See plan status and payment history",
    locked: (date: string) => `Available after ${date}`,
    lockedNote: "The Flash Pass can be bought once your Live or Pro plan has ended.",
    upgradeNote:
      "A higher plan starts as soon as you pay, with a fresh quota, and the rest of your current plan stops. The same or a lower plan starts when your current plan ends.",
  },
});

export function PlansView({
  initialPlans,
  initialActive,
}: {
  initialPlans: Plan[];
  initialActive: ActivePlan;
}) {
  const locale = useLocale();
  const t = COPY[locale];
  const [serverPlans, setPlans] = useState<Plan[]>(initialPlans);
  const [active, setActive] = useState<ActivePlan>(initialActive);
  const plans = localizePlans(serverPlans, locale);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchPlans(), fetchCurrentPlan()]).then(([nextPlans, currentResult]) => {
      if (cancelled) return;
      setPlans(nextPlans);
      if (currentResult.ok) {
        setActive(currentResult.plan);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const paid = active.plan_id !== "free";
  const activeName = planName(plans, active.plan_id, locale);
  const formattedEnd = formatPlanTime(active.ends_at, locale);
  const locked = flashLocked(active);
  const lockedUntil = formatPlanDate(active.flash_locked_until ?? null, locale) ?? "";
  const activeTier = active.tier ?? 0;

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-h1">{t.title}</h1>
        <p className="text-body max-w-2xl text-ink-secondary">{t.lead}</p>
      </header>

      <p role="status" className="text-body-sm flex flex-wrap items-center gap-3 text-ink-secondary">
        {paid ? (
          <>
            <Badge tone="success">{t.active(activeName)}</Badge>
            <span>
              {formattedEnd ? t.until(formattedEnd) : ""}
              {t.sandbox}
            </span>
          </>
        ) : (
          <>
            <Badge tone="accent">{t.yours(activeName)}</Badge>
            <span>{t.sandbox}</span>
          </>
        )}
      </p>
      <Link href="/plans/status" className={buttonVariants({ variant: "outline", className: "-mt-6 w-fit" })}>
        {t.details}
      </Link>

      {active.usage && (
        <div className="border-t border-border-default pt-6">
          <PlanUsageSummary usage={active.usage} locale={locale} />
        </div>
      )}
      {paid && <p className="text-body-sm max-w-3xl text-ink-secondary">{t.upgradeNote}</p>}

      <PlanCards
        plans={plans}
        action={(plan) =>
          plan.id === "free" ? (
            <p className="text-label flex min-h-11 items-center justify-center border border-border-default text-ink-secondary">
              {paid ? t.basic : t.current}
            </p>
          ) : plan.id === "flash" && locked ? (
            <div className="flex flex-col gap-1">
              <p className="text-label flex min-h-11 items-center justify-center border border-border-default px-2 py-2 text-center text-ink-tertiary">
                {t.locked(lockedUntil)}
              </p>
              <p className="text-caption text-ink-secondary">{t.lockedNote}</p>
            </div>
          ) : (
            <Link
              href={`/plans/checkout?plan=${plan.id}`}
              className={buttonVariants({ variant: plan.featured ? "default" : "outline", className: "h-auto min-h-11 w-full py-2 text-center whitespace-normal" })}
            >
              {plan.id === active.plan_id ? t.renew(plan.name) : paid && plan.tier > activeTier ? t.upgrade(plan.name) : plan.cta}
            </Link>
          )
        }
      />

      <section className="flex flex-col gap-2 border-t border-border-default pt-6">
        <h2 className="text-h2">{t.campus}</h2>
        <p className="text-body text-ink-secondary">{institutionNote(locale)}</p>
      </section>
    </div>
  );
}
