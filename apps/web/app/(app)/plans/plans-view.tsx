"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { PlanCards } from "@/components/plan-cards";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { useLocale } from "@/lib/i18n/client";
import { defineCopy } from "@/lib/i18n/locale";
import {
  fetchCurrentPlan,
  fetchPlans,
  findPlan,
  formatPlanDate,
  institutionNote,
  planStatus,
  localizePlans,
  type ActivePlan,
  type Plan,
} from "@/lib/plans";

const COPY = defineCopy({
  id: {
    title: "Paket",
    lead: "Mulai gratis. Beli paket hanya saat Anda memang punya wawancara dalam waktu dekat.",
    active: (name: string) => `Paket aktif: ${name}`,
    until: (date: string) => `Aktif sampai ${date}. `,
    sandbox: "Pembayaran memakai Midtrans sandbox. Tidak ada uang sungguhan yang ditarik.",
    yours: (name: string) => `Paket Anda: ${name}`,
    current: "Paket Anda saat ini",
    basic: "Paket dasar",
    renew: (name: string) => `Perpanjang ${name}`,
    campus: "Kampus dan institusi",
    grace: (name: string) => `Masa tenggang: ${name}`,
    details: "Lihat status paket dan riwayat pembayaran",
  },
  en: {
    title: "Plans",
    lead: "Start for free. Buy a plan only when you really have an interview coming up.",
    active: (name: string) => `Active plan: ${name}`,
    until: (date: string) => `Active until ${date}. `,
    sandbox: "Payments use the Midtrans sandbox. No real money is taken.",
    yours: (name: string) => `Your plan: ${name}`,
    current: "Your current plan",
    basic: "Basic plan",
    renew: (name: string) => `Renew ${name}`,
    campus: "Campuses and institutions",
    grace: (name: string) => `Grace period: ${name}`,
    details: "See plan status and payment history",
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

  const activeName = findPlan(plans, active.plan_id)?.name ?? active.plan_id;
  const formattedEnd = formatPlanDate(active.ends_at, locale);
  const inGrace = planStatus(active).phase === "grace";

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-h1">{t.title}</h1>
        <p className="text-body max-w-2xl text-ink-secondary">{t.lead}</p>
      </header>

      <p role="status" className="text-body-sm flex flex-wrap items-center gap-3 text-ink-secondary">
        {active.plan_id !== "free" ? (
          <>
            <Badge tone={inGrace ? "warning" : "success"}>{inGrace ? t.grace(activeName) : t.active(activeName)}</Badge>
            <span>
              {formattedEnd && !inGrace ? t.until(formattedEnd) : ""}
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

      <PlanCards
        plans={plans}
        action={(plan) =>
          plan.id === "free" ? (
            <p className="text-label flex min-h-11 items-center justify-center border border-border-default text-ink-secondary">
              {active.plan_id === "free" ? t.current : t.basic}
            </p>
          ) : (
            <Link
              href={`/plans/checkout?plan=${plan.id}`}
              className={buttonVariants({ variant: plan.featured ? "default" : "outline", className: "w-full" })}
            >
              {plan.id === active.plan_id ? t.renew(plan.name) : plan.cta}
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
