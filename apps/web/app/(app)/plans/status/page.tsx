import Link from "next/link";

import { Badge, type BadgeTone } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { getLocale } from "@/lib/i18n/server";
import {
  findPlan,
  formatPlanDate,
  formatRupiah,
  GRACE_DAYS,
  localizePlans,
  mergeServerPlans,
  normalizeActivePlan,
  paymentOutcome,
  planStatus,
  PLANS,
  type PaymentOrder,
  type PaymentOutcome,
  type PlanPhase,
  type ServerPlan,
} from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";

const COPY = {
  id: {
    title: "Status paket",
    lead: "Lihat berapa lama paket Anda masih aktif dan semua pembayaran Anda.",
    phases: { free: "Gratis", active: "Aktif", grace: "Masa tenggang" } as Record<PlanPhase, string>,
    current: "Paket saat ini",
    started: "Mulai",
    ends: "Berakhir",
    graceUntil: "Masa tenggang sampai",
    daysLeft: (n: number) => `${n} hari lagi`,
    usedLabel: "Masa aktif yang sudah terpakai",
    used: (percent: number) => `${percent}% masa aktif sudah terpakai`,
    graceTitle: "Paket Anda sudah berakhir",
    graceText: (days: number, date: string) =>
      `Anda masih bisa memakai paket ini selama masa tenggang ${days} hari, sampai ${date}. Setelah itu paket berhenti dan akun kembali ke Gratis.`,
    graceLabel: "Masa tenggang yang sudah terpakai",
    graceLeft: (n: number) => `${n} hari masa tenggang tersisa`,
    graceNote: (days: number) =>
      `Setelah paket berakhir, ada masa tenggang ${days} hari sebelum paket berhenti. Perpanjang kapan saja; masa aktif baru ditambahkan ke sisa masa aktif Anda.`,
    renew: "Perpanjang paket",
    freeText: "Anda memakai paket Gratis.",
    seePlans: "Lihat paket",
    history: "Riwayat pembayaran",
    historyEmpty: "Belum ada pembayaran.",
    date: "Tanggal",
    plan: "Paket",
    amount: "Jumlah",
    status: "Status",
    order: "Nomor pesanan",
    outcomes: { approved: "Disetujui", declined: "Ditolak", pending: "Menunggu" } as Record<PaymentOutcome, string>,
    outcomeNote: "Pembayaran yang ditolak atau kedaluwarsa tidak menarik biaya apa pun.",
    back: "Kembali ke paket",
    dateLocale: "id-ID",
  },
  en: {
    title: "Plan status",
    lead: "See how long your plan stays active and all of your payments.",
    phases: { free: "Free", active: "Active", grace: "Grace period" } as Record<PlanPhase, string>,
    current: "Current plan",
    started: "Started",
    ends: "Ends",
    graceUntil: "Grace period until",
    daysLeft: (n: number) => `${n} day${n === 1 ? "" : "s"} left`,
    usedLabel: "Plan time used",
    used: (percent: number) => `${percent}% of the plan time used`,
    graceTitle: "Your plan has ended",
    graceText: (days: number, date: string) =>
      `You can keep using this plan during a ${days}-day grace period, until ${date}. After that the plan stops and your account goes back to Free.`,
    graceLabel: "Grace period used",
    graceLeft: (n: number) => `${n} grace day${n === 1 ? "" : "s"} left`,
    graceNote: (days: number) =>
      `When a plan ends there is a ${days}-day grace period before it stops. Renew at any time; the new time is added to whatever is left.`,
    renew: "Renew plan",
    freeText: "You are on the Free plan.",
    seePlans: "See plans",
    history: "Payment history",
    historyEmpty: "No payments yet.",
    date: "Date",
    plan: "Plan",
    amount: "Amount",
    status: "Status",
    order: "Order number",
    outcomes: { approved: "Approved", declined: "Declined", pending: "Pending" } as Record<PaymentOutcome, string>,
    outcomeNote: "Declined or expired payments never charge you anything.",
    back: "Back to plans",
    dateLocale: "en-GB",
  },
};

const PHASE_TONES: Record<PlanPhase, BadgeTone> = { free: "neutral", active: "success", grace: "warning" };
const OUTCOME_TONES: Record<PaymentOutcome, BadgeTone> = { approved: "success", declined: "danger", pending: "warning" };

export async function generateMetadata() {
  return { title: `${COPY[await getLocale()].title} · EchoCV` };
}

export default async function PlanStatusPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user?.id ?? "";
  const [{ data: planRows }, { data: subscription }, { data: orderRows }] = await Promise.all([
    supabase.from("plans").select("id, name, price_idr, duration_days").order("price_idr", { ascending: true }),
    supabase.from("subscriptions").select("plan_id, starts_at, ends_at").eq("user_id", userId).maybeSingle(),
    supabase
      .from("payment_orders")
      .select("id, plan_id, amount_idr, status, created_at, paid_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const locale = await getLocale();
  const t = COPY[locale];
  const plans = localizePlans(
    Array.isArray(planRows) && planRows.length ? mergeServerPlans(planRows as ServerPlan[]) : PLANS,
    locale,
  );
  const status = planStatus(normalizeActivePlan(subscription));
  const plan = findPlan(plans, status.planId);
  const date = (iso: string | null) => formatPlanDate(iso, locale) ?? "–";
  const orders = (orderRows ?? []) as PaymentOrder[];
  const orderDate = new Intl.DateTimeFormat(t.dateLocale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  });

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-h1">{t.title}</h1>
        <p className="text-body max-w-2xl text-ink-secondary">{t.lead}</p>
      </header>

      <section className="flex flex-col gap-6 border-t border-ink-primary pt-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <p className="text-label text-ink-secondary">{t.current}</p>
            <h2 className="text-h2">{plan?.name ?? status.planId}</h2>
          </div>
          <Badge tone={PHASE_TONES[status.phase]}>{t.phases[status.phase]}</Badge>
        </div>

        {status.phase === "free" ? (
          <div className="flex flex-col items-start gap-4">
            <p className="text-body text-ink-secondary">{t.freeText}</p>
            <ul className="text-body-sm flex list-disc flex-col gap-1 pl-5 text-ink-secondary">
              {(plan?.features ?? []).map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
            <Link href="/plans" className={buttonVariants()}>
              {t.seePlans}
            </Link>
          </div>
        ) : (
          <>
            <dl className="grid gap-x-10 gap-y-3 sm:grid-cols-3">
              <div className="flex flex-col gap-1 border-b border-border-default pb-3">
                <dt className="text-body-sm text-ink-secondary">{t.started}</dt>
                <dd className="text-body">{date(status.startsAt)}</dd>
              </div>
              <div className="flex flex-col gap-1 border-b border-border-default pb-3">
                <dt className="text-body-sm text-ink-secondary">{t.ends}</dt>
                <dd className="text-body">{date(status.endsAt)}</dd>
              </div>
              <div className="flex flex-col gap-1 border-b border-border-default pb-3">
                <dt className="text-body-sm text-ink-secondary">{t.graceUntil}</dt>
                <dd className="text-body">{date(status.graceEndsAt)}</dd>
              </div>
            </dl>

            <div className="flex flex-col gap-2">
              <div className="text-body-sm flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-semibold">{t.used(Math.round(status.usedFraction * 100))}</span>
                <span className="text-ink-secondary">{t.daysLeft(status.daysLeft)}</span>
              </div>
              <ProgressBar label={t.usedLabel} value={status.usedFraction} />
            </div>

            {status.phase === "grace" && (
              <div role="status" className="flex flex-col gap-3 border-l-2 border-warning-fill bg-surface-card px-4 py-4">
                <p className="text-body font-semibold">{t.graceTitle}</p>
                <p className="text-body-sm text-ink-secondary">{t.graceText(GRACE_DAYS, date(status.graceEndsAt))}</p>
                <div className="flex flex-col gap-2">
                  <span className="text-body-sm">{t.graceLeft(status.graceDaysLeft)}</span>
                  <ProgressBar label={t.graceLabel} value={status.graceUsedFraction} tone="warning" />
                </div>
              </div>
            )}

            <p className="text-body-sm text-ink-secondary">{t.graceNote(GRACE_DAYS)}</p>
            <div className="flex flex-wrap items-center gap-4">
              <Link href={`/plans/checkout?plan=${status.planId}`} className={buttonVariants()}>
                {t.renew}
              </Link>
              <Link href="/plans" className={buttonVariants({ variant: "link", size: "text" })}>
                {t.seePlans}
              </Link>
            </div>
          </>
        )}
      </section>

      <section className="flex flex-col gap-4 border-t border-border-default pt-6">
        <h2 className="text-h2">{t.history}</h2>
        {orders.length === 0 ? (
          <p className="text-body text-ink-secondary">{t.historyEmpty}</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left">
                <thead className="border-b border-border-strong bg-surface-subtle">
                  <tr className="text-label text-ink-secondary">
                    <th className="px-3 py-2 font-semibold">{t.date}</th>
                    <th className="py-2 font-semibold">{t.plan}</th>
                    <th className="py-2 font-semibold">{t.amount}</th>
                    <th className="py-2 font-semibold">{t.status}</th>
                    <th className="py-2 pr-3 font-semibold">{t.order}</th>
                  </tr>
                </thead>
                <tbody className="text-body-sm">
                  {orders.map((order) => {
                    const outcome = paymentOutcome(order);
                    return (
                      <tr key={order.id} className="border-t border-border-default">
                        <td className="py-4 pr-3 pl-3">{orderDate.format(new Date(order.created_at))}</td>
                        <td className="py-4">{findPlan(plans, order.plan_id)?.name ?? order.plan_id}</td>
                        <td className="py-4 font-mono">{formatRupiah(order.amount_idr)}</td>
                        <td className="py-4">
                          <Badge tone={OUTCOME_TONES[outcome]}>{t.outcomes[outcome]}</Badge>
                        </td>
                        <td className="py-4 pr-3 font-mono text-[13px] break-all text-ink-secondary">{order.id}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="text-body-sm text-ink-secondary">{t.outcomeNote}</p>
          </>
        )}
      </section>

      <Link href="/plans" className={buttonVariants({ variant: "link", size: "text", className: "w-fit" })}>
        {t.back}
      </Link>
    </div>
  );
}
