import billing from "@echocv/shared/billing.json";

import type { Locale } from "@/lib/i18n/locale";

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
const PENDING_EXPIRES_MS = billing.pendingPaymentExpiresHours * HOUR_MS;

export type PaidPlanId = "flash" | "live" | "pro" | "pro_yearly";

export type PlanId = "free" | PaidPlanId;

export type RetiredPlanId = "sprint" | "premium" | "yearly";

export type PeriodPlanId = PaidPlanId | RetiredPlanId;

export type SessionMode = "live" | "upload";

export type Plan = {
  id: PlanId;
  name: string;
  price: string;
  priceIdr: number;
  period: string;
  durationDays: number;
  tier: number;
  liveSessions: number;
  uploadSessions: number;
  features: string[];
  cta: string;
  featured?: boolean;
};

export type ServerPlan = {
  id: string;
  name: string;
  price_idr: number;
  duration_days: number;
  tier?: number;
  live_sessions?: number;
  upload_sessions?: number;
};

export type ModeUsage = { used: number; limit: number };

export type PlanUsage = {
  plan_id: string;
  window_start: string;
  window_end: string;
  live: ModeUsage;
  upload: ModeUsage;
};

export type PlanPeriod = { plan_id: PeriodPlanId; starts_at: string; ends_at: string };

export type ActivePlan = {
  plan_id: "free" | PeriodPlanId;
  starts_at: string | null;
  ends_at: string | null;
  tier?: number;
  chain_ends_at?: string | null;
  queued?: PlanPeriod[];
  flash_locked_until?: string | null;
  usage?: PlanUsage | null;
};

export type CheckoutOrder = {
  order_id: string;
  token: string;
  redirect_url: string;
};

export type CheckoutResult =
  | { ok: true; order: CheckoutOrder }
  | { ok: false; message: string; status?: number };

export type CheckoutStage = "review" | "pending" | "success" | "failed";

export const PLAN_COLUMNS = "id, name, price_idr, duration_days, tier, live_sessions, upload_sessions";

const PAID_PLAN_IDS: readonly PaidPlanId[] =["flash", "live", "pro", "pro_yearly"];
const RETIRED_PLAN_IDS: readonly RetiredPlanId[] = ["sprint", "premium", "yearly"];

export const DEFAULT_SERVER_PLANS: Required<ServerPlan>[] = [
  { id: "free", name: "Gratis", price_idr: 0, duration_days: 30, tier: 0, live_sessions: 3, upload_sessions: 0 },
  { id: "flash", name: "Flash Pass", price_idr: 9900, duration_days: 1, tier: 1, live_sessions: 5, upload_sessions: 1 },
  { id: "live", name: "Live Bulanan", price_idr: 19900, duration_days: 30, tier: 2, live_sessions: 15, upload_sessions: 0 },
  { id: "pro", name: "Pro Bulanan", price_idr: 39900, duration_days: 30, tier: 3, live_sessions: 20, upload_sessions: 5 },
  { id: "pro_yearly", name: "Pro Tahunan", price_idr: 449000, duration_days: 365, tier: 4, live_sessions: 20, upload_sessions: 5 },
];

const FEATURED_PLAN: PlanId = "pro";

const PLAN_COPY = {
  id: {
    names: {
      free: "Gratis",
      flash: "Flash Pass",
      live: "Live Bulanan",
      pro: "Pro Bulanan",
      pro_yearly: "Pro Tahunan",
      sprint: "Sprint Pass",
      premium: "Premium",
      yearly: "Tahunan",
    } as Record<PlanId | RetiredPlanId, string>,
    ctas: {
      free: "Mulai gratis",
      flash: "Beli Flash Pass",
      live: "Pilih Live Bulanan",
      pro: "Pilih Pro Bulanan",
      pro_yearly: "Pilih Pro Tahunan",
    } as Record<PlanId, string>,
    sessions: (live: number, upload: number) =>
      upload > 0 ? `${live} sesi Live dan ${upload} sesi Unggah` : `${live} sesi Live`,
    perMonth: "per bulan",
    per30Days: "per 30 hari",
    every30Days: "setiap 30 hari",
    noUpload: "Mode Unggah tidak termasuk",
    upload: "Analisis video rekaman wawancara Anda",
    resetsMonthly: "Kuota kembali setiap tanggal 1",
    lasts24Hours: "Berlaku 24 jam sejak pembayaran",
    lastsYear: "Berlaku 365 hari",
    noRenewal: "Tidak diperpanjang otomatis",
    saves: (amount: string, monthly: string) => `Hemat ${amount} dibanding 12 bulan ${monthly}`,
  },
  en: {
    names: {
      free: "Free",
      flash: "Flash Pass",
      live: "Live Monthly",
      pro: "Pro Monthly",
      pro_yearly: "Pro Yearly",
      sprint: "Sprint Pass",
      premium: "Premium",
      yearly: "Yearly",
    } as Record<PlanId | RetiredPlanId, string>,
    ctas: {
      free: "Start free",
      flash: "Buy Flash Pass",
      live: "Choose Live Monthly",
      pro: "Choose Pro Monthly",
      pro_yearly: "Choose Pro Yearly",
    } as Record<PlanId, string>,
    sessions: (live: number, upload: number) =>
      upload > 0
        ? `${live} Live and ${upload} Upload session${upload === 1 ? "" : "s"}`
        : `${live} Live session${live === 1 ? "" : "s"}`,
    perMonth: "a month",
    per30Days: "every 30 days",
    every30Days: "every 30 days",
    noUpload: "Upload mode not included",
    upload: "Analysis of your recorded interview videos",
    resetsMonthly: "Quota resets on the 1st of each month",
    lasts24Hours: "Lasts 24 hours from payment",
    lastsYear: "Lasts 365 days",
    noRenewal: "Never renews automatically",
    saves: (amount: string, monthly: string) => `Save ${amount} compared with 12 months of ${monthly}`,
  },
};

export const INSTITUTION_NOTE = "Untuk kampus dan institusi: Rp 50.000 per mahasiswa per tahun.";

export function institutionNote(locale: Locale = "id"): string {
  return locale === "en" ? "For campuses and institutions: Rp 50.000 per student per year." : INSTITUTION_NOTE;
}

export function formatRupiah(amountIdr: number): string {
  return `Rp ${new Intl.NumberFormat("id-ID").format(amountIdr)}`;
}

export function formatDurationPeriod(durationDays: number, locale: Locale = "id"): string {
  if (locale === "en") {
    if (durationDays === 1) return "for 24 hours";
    if (durationDays === 30) return "per month";
    if (durationDays === 365) return "per year";
    return `for ${durationDays} days`;
  }
  if (durationDays === 1) return "untuk 24 jam";
  if (durationDays === 30) return "per bulan";
  if (durationDays === 365) return "per tahun";
  return `untuk ${durationDays} hari`;
}

export function formatDurationLength(durationDays: number, locale: Locale = "id"): string {
  if (locale === "en") return durationDays === 1 ? "24 hours" : `${durationDays} days`;
  return durationDays === 1 ? "24 jam" : `${durationDays} hari`;
}

export function isPaidPlanId(value: string | null | undefined): value is PaidPlanId {
  return PAID_PLAN_IDS.includes(value as PaidPlanId);
}

export function isPeriodPlanId(value: string | null | undefined): value is PeriodPlanId {
  return isPaidPlanId(value) || RETIRED_PLAN_IDS.includes(value as RetiredPlanId);
}

function isPlanId(value: string): value is PlanId {
  return value === "free" || isPaidPlanId(value);
}

function planFeatures(plan: Plan, plans: Plan[], locale: Locale): string[] {
  const t = PLAN_COPY[locale];
  const sessions = t.sessions(plan.liveSessions, plan.uploadSessions);
  const uploadLine = plan.uploadSessions > 0 ? t.upload : t.noUpload;
  if (plan.id === "free") return [`${sessions} ${t.perMonth}`, uploadLine, t.resetsMonthly];
  if (plan.durationDays === 1) return [sessions, t.lasts24Hours, t.noRenewal];
  if (plan.durationDays > 30) {
    const monthly = plans.find((other) => other.durationDays === 30 && other.tier === plan.tier - 1 && other.uploadSessions === plan.uploadSessions);
    const saving = monthly ? monthly.priceIdr * 12 - plan.priceIdr : 0;
    return [
      `${sessions} ${t.every30Days}`,
      t.lastsYear,
      saving > 0 && monthly ? t.saves(formatRupiah(saving), monthly.name) : t.noRenewal,
    ];
  }
  return [`${sessions} ${t.per30Days}`, uploadLine, t.noRenewal];
}

function planFromRow(row: ServerPlan, fallback: Required<ServerPlan> | undefined, locale: Locale): Plan | null {
  if (!isPlanId(row.id)) return null;
  const t = PLAN_COPY[locale];
  const durationDays = row.duration_days ?? fallback?.duration_days ?? 30;
  return {
    id: row.id,
    name: locale === "id" ? row.name || t.names[row.id] : t.names[row.id],
    price: formatRupiah(row.price_idr),
    priceIdr: row.price_idr,
    period: formatDurationPeriod(durationDays, locale),
    durationDays,
    tier: row.tier ?? fallback?.tier ?? 0,
    liveSessions: row.live_sessions ?? fallback?.live_sessions ?? 0,
    uploadSessions: row.upload_sessions ?? fallback?.upload_sessions ?? 0,
    features: [],
    cta: t.ctas[row.id],
    featured: row.id === FEATURED_PLAN,
  };
}

function buildPlans(rows: ServerPlan[], locale: Locale): Plan[] {
  const plans = rows
    .map((row) => planFromRow(row, DEFAULT_SERVER_PLANS.find((base) => base.id === row.id), locale))
    .filter((plan): plan is Plan => plan !== null)
    .sort((a, b) => a.tier - b.tier || a.priceIdr - b.priceIdr);
  return plans.map((plan) => ({ ...plan, features: planFeatures(plan, plans, locale) }));
}

export const PLANS: Plan[] = buildPlans(DEFAULT_SERVER_PLANS, "id");

export function mergeServerPlans(serverPlans: ServerPlan[]): Plan[] {
  const known = serverPlans.filter((row) => row && isPlanId(row.id));
  if (!known.some((row) => isPaidPlanId(row.id))) return PLANS;
  const rows = known.some((row) => row.id === "free")
    ? known
    : [DEFAULT_SERVER_PLANS[0], ...known];
  return buildPlans(rows, "id");
}

export function localizePlans(plans: Plan[], locale: Locale = "id"): Plan[] {
  if (locale === "id") return plans;
  const rows: ServerPlan[] = plans.map((plan) => ({
    id: plan.id,
    name: plan.name,
    price_idr: plan.priceIdr,
    duration_days: plan.durationDays,
    tier: plan.tier,
    live_sessions: plan.liveSessions,
    upload_sessions: plan.uploadSessions,
  }));
  return buildPlans(rows, locale);
}

export function findPlan(plans: Plan[], id: string | null | undefined): Plan | null {
  if (!id) return null;
  return plans.find((plan) => plan.id === id) ?? null;
}

export function planName(plans: Plan[], id: string, locale: Locale = "id"): string {
  return findPlan(plans, id)?.name ?? PLAN_COPY[locale].names[id as PlanId | RetiredPlanId] ?? id;
}

export function formatPlanDate(iso: string | null, locale: Locale = "id"): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

export function formatPlanTime(iso: string | null, locale: Locale = "id"): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

const FREE_ACTIVE_PLAN: ActivePlan = { plan_id: "free", starts_at: null, ends_at: null };

const iso = (value: number) => new Date(value).toISOString();
const ms = (value: string) => new Date(value).getTime();

export function computeActivePlan(
  input: {
    periods: { plan_id: unknown; starts_at: unknown; ends_at: unknown }[];
    tiers?: Record<string, number>;
  },
  nowMs = Date.now(),
): ActivePlan {
  const periods = input.periods
    .filter(
      (p): p is PlanPeriod =>
        typeof p.plan_id === "string" &&
        isPeriodPlanId(p.plan_id) &&
        typeof p.starts_at === "string" &&
        typeof p.ends_at === "string" &&
        ms(p.ends_at) > ms(p.starts_at),
    )
    .map((p) => ({ plan_id: p.plan_id, starts_at: p.starts_at, ends_at: p.ends_at }))
    .sort((a, b) => ms(a.starts_at) - ms(b.starts_at));
  const current = periods.filter((p) => ms(p.starts_at) <= nowMs && nowMs < ms(p.ends_at)).at(-1);
  if (!current) return FREE_ACTIVE_PLAN;

  const lockEnds = periods.filter((p) => p.plan_id !== "flash" && ms(p.ends_at) > nowMs).map((p) => ms(p.ends_at));
  const chainEnd = Math.max(...periods.filter((p) => ms(p.ends_at) > nowMs).map((p) => ms(p.ends_at)));
  return {
    plan_id: current.plan_id,
    starts_at: current.starts_at,
    ends_at: current.ends_at,
    tier: input.tiers?.[current.plan_id] ?? 0,
    chain_ends_at: iso(chainEnd),
    queued: periods.filter((p) => ms(p.starts_at) > nowMs),
    flash_locked_until: lockEnds.length ? iso(Math.max(...lockEnds)) : null,
  };
}

const count = (value: unknown) => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.floor(value) : null);

export function normalizeUsage(raw: unknown): PlanUsage | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const mode = (value: unknown): ModeUsage | null => {
    if (!value || typeof value !== "object") return null;
    const used = count((value as Record<string, unknown>).used);
    const limit = count((value as Record<string, unknown>).limit);
    return used === null || limit === null ? null : { used, limit };
  };
  const live = mode(row.live);
  const upload = mode(row.upload);
  if (
    typeof row.plan_id !== "string" ||
    typeof row.window_start !== "string" ||
    typeof row.window_end !== "string" ||
    !live ||
    !upload
  ) {
    return null;
  }
  return { plan_id: row.plan_id, window_start: row.window_start, window_end: row.window_end, live, upload };
}

export function usageFromRow(row: unknown): PlanUsage | null {
  if (!row || typeof row !== "object") return null;
  const r = row as Record<string, unknown>;
  return normalizeUsage({
    plan_id: r.current_plan,
    window_start: r.window_start,
    window_end: r.window_end,
    live: { used: r.live_used, limit: r.live_limit },
    upload: { used: r.upload_used, limit: r.upload_limit },
  });
}

export function normalizeActivePlan(body: unknown): ActivePlan {
  if (!body || typeof body !== "object" || Array.isArray(body)) return FREE_ACTIVE_PLAN;
  const raw = body as Record<string, unknown>;
  const text = (value: unknown) => (typeof value === "string" ? value : null);
  const usage = normalizeUsage(raw.usage);
  if (typeof raw.plan_id !== "string" || !isPeriodPlanId(raw.plan_id)) {
    return usage ? { ...FREE_ACTIVE_PLAN, usage } : FREE_ACTIVE_PLAN;
  }
  const queued = Array.isArray(raw.queued)
    ? (raw.queued as Record<string, unknown>[]).filter(
        (p): p is PlanPeriod =>
          typeof p?.plan_id === "string" && isPeriodPlanId(p.plan_id) && !!text(p.starts_at) && !!text(p.ends_at),
      )
    : [];
  return {
    plan_id: raw.plan_id,
    starts_at: text(raw.starts_at),
    ends_at: text(raw.ends_at),
    tier: typeof raw.tier === "number" ? raw.tier : 0,
    chain_ends_at: text(raw.chain_ends_at) ?? text(raw.ends_at),
    queued,
    flash_locked_until: text(raw.flash_locked_until),
    ...(usage ? { usage } : {}),
  };
}

export type PlanPhase = "free" | "active";

export type PlanStatus = {
  phase: PlanPhase;
  planId: ActivePlan["plan_id"];
  startsAt: string | null;
  endsAt: string | null;
  chainEndsAt: string | null;
  queued: PlanPeriod[];
  usedFraction: number;
  daysLeft: number;
  hoursLeft: number;
};

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export function planStatus(active: ActivePlan, nowMs = Date.now()): PlanStatus {
  if (active.plan_id === "free" || !active.ends_at) {
    return {
      phase: "free",
      planId: "free",
      startsAt: null,
      endsAt: null,
      chainEndsAt: null,
      queued: [],
      usedFraction: 0,
      daysLeft: 0,
      hoursLeft: 0,
    };
  }
  const endsMs = ms(active.ends_at);
  const startsMs = active.starts_at ? ms(active.starts_at) : endsMs;
  return {
    phase: "active",
    planId: active.plan_id,
    startsAt: active.starts_at,
    endsAt: active.ends_at,
    chainEndsAt: active.chain_ends_at ?? active.ends_at,
    queued: active.queued ?? [],
    usedFraction: endsMs > startsMs ? clamp((nowMs - startsMs) / (endsMs - startsMs)) : 1,
    daysLeft: Math.max(0, Math.ceil((endsMs - nowMs) / DAY_MS)),
    hoursLeft: Math.max(0, Math.ceil((endsMs - nowMs) / HOUR_MS)),
  };
}

export function flashLocked(active: ActivePlan, nowMs = Date.now()): boolean {
  return Boolean(active.flash_locked_until && ms(active.flash_locked_until) > nowMs);
}

export function sessionsLeft(usage: PlanUsage | null | undefined, mode: SessionMode): number | null {
  if (!usage) return null;
  return Math.max(0, usage[mode].limit - usage[mode].used);
}

export type PurchaseTiming = { kind: "now" | "upgrade" | "queued"; startsAt: string; endsAt: string };

export function purchaseTiming(active: ActivePlan, plan: Pick<Plan, "tier" | "durationDays">, nowMs = Date.now()): PurchaseTiming {
  const length = plan.durationDays * DAY_MS;
  const running = active.plan_id !== "free" && active.ends_at && ms(active.ends_at) > nowMs;
  if (!running) return { kind: "now", startsAt: iso(nowMs), endsAt: iso(nowMs + length) };
  if (plan.tier > (active.tier ?? 0)) return { kind: "upgrade", startsAt: iso(nowMs), endsAt: iso(nowMs + length) };
  const start = ms(active.chain_ends_at ?? active.ends_at ?? iso(nowMs));
  return { kind: "queued", startsAt: iso(start), endsAt: iso(start + length) };
}

export type PaymentOrder = {
  id: string;
  plan_id: string;
  amount_idr: number;
  status: string;
  created_at: string;
  paid_at: string | null;
};

export type PaymentOutcome = "approved" | "declined" | "pending";

export function paymentOutcome(order: Pick<PaymentOrder, "status" | "created_at">, nowMs = Date.now()): PaymentOutcome {
  if (order.status === "paid") return "approved";
  if (order.status === "failed" || order.status === "expired") return "declined";
  return nowMs - new Date(order.created_at).getTime() > PENDING_EXPIRES_MS ? "declined" : "pending";
}

export function isMidtransUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      (parsed.hostname === "app.sandbox.midtrans.com" || parsed.hostname === "app.midtrans.com")
    );
  } catch {
    return false;
  }
}

export function snapScriptUrl(isProduction: boolean): string {
  return isProduction
    ? "https://app.midtrans.com/snap/snap.js"
    : "https://app.sandbox.midtrans.com/snap/snap.js";
}

export function hasSubscriptionActivated(
  current: ActivePlan,
  baseline: ActivePlan,
  expectedPlanId: PaidPlanId,
): boolean {
  if (current.plan_id === "free" || !current.ends_at) return false;
  if (current.plan_id === expectedPlanId && current.starts_at !== baseline.starts_at) return true;
  const currentEnd = current.chain_ends_at ?? current.ends_at;
  const baselineEnd = baseline.chain_ends_at ?? baseline.ends_at;
  if (baseline.plan_id === "free" || !baselineEnd) {
    return current.plan_id === expectedPlanId || (current.queued ?? []).some((p) => p.plan_id === expectedPlanId);
  }
  return new Date(currentEnd).getTime() > new Date(baselineEnd).getTime();
}

export function initialCheckoutStage(params: {
  status?: string;
  transaction_status?: string;
}): CheckoutStage {
  const status = params.status?.toLowerCase();
  if (status === "success" || status === "pending" || status === "failed") {
    return status;
  }
  const txStatus = params.transaction_status?.toLowerCase();
  if (txStatus === "settlement" || txStatus === "capture") return "success";
  if (txStatus === "pending") return "pending";
  if (txStatus === "deny" || txStatus === "cancel" || txStatus === "expire" || txStatus === "failure") {
    return "failed";
  }
  return "review";
}

const FETCH_COPY = {
  id: {
    offline: "Koneksi terputus. Periksa internet Anda, lalu coba lagi.",
    signedOutPlan: "Sesi masuk Anda berakhir. Masuk lagi untuk melihat paket Anda.",
    planFailed: "Status paket belum bisa dimuat. Coba lagi sebentar lagi.",
    planUnreadable: "Data paket dari server tidak terbaca. Coba lagi sebentar lagi.",
    signedOutPay: "Sesi masuk Anda berakhir. Masuk lagi untuk melanjutkan pembayaran.",
    unknownPlan: "Paket yang dipilih tidak tersedia. Pilih paket lain.",
    sandboxOff: "Pembayaran sandbox Midtrans belum diaktifkan di server ini.",
    midtransDown: "Layanan pembayaran Midtrans belum merespons. Coba lagi sebentar lagi.",
    payFailed: "Pembayaran belum bisa dimulai. Coba lagi sebentar lagi.",
    locked: (until: string | null) =>
      `Flash Pass bisa dibeli setelah paket Live atau Pro Anda berakhir${until ? ` pada ${until}` : ""}.`,
  },
  en: {
    offline: "The connection dropped. Check your internet, then try again.",
    signedOutPlan: "Your sign-in has expired. Sign in again to see your plan.",
    planFailed: "Your plan status could not be loaded. Try again in a moment.",
    planUnreadable: "The plan data from the server could not be read. Try again in a moment.",
    signedOutPay: "Your sign-in has expired. Sign in again to continue the payment.",
    unknownPlan: "The chosen plan is not available. Choose another plan.",
    sandboxOff: "The Midtrans sandbox payment is not turned on for this server.",
    midtransDown: "The Midtrans payment service is not responding. Try again in a moment.",
    payFailed: "The payment could not be started. Try again in a moment.",
    locked: (until: string | null) =>
      `Flash Pass can be bought once your Live or Pro plan has ended${until ? ` on ${until}` : ""}.`,
  },
};

export async function fetchPlans(fetcher: typeof fetch = fetch): Promise<Plan[]> {
  const res = await fetcher("/api/plans").catch(() => null);
  if (!res || !res.ok) return PLANS;
  const body = (await res.json().catch(() => null)) as { plans?: unknown } | null;
  if (!body || !Array.isArray(body.plans)) return PLANS;
  return mergeServerPlans(body.plans as ServerPlan[]);
}

export async function fetchCurrentPlan(
  fetcher: typeof fetch = fetch,
  locale: Locale = "id",
): Promise<{ ok: true; plan: ActivePlan } | { ok: false; message: string }> {
  const t = FETCH_COPY[locale];
  const res = await fetcher("/api/plan", { cache: "no-store" }).catch(() => null);
  if (!res) return { ok: false, message: t.offline };
  if (res.status === 401) {
    return { ok: false, message: t.signedOutPlan };
  }
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok) return { ok: false, message: t.planFailed };
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, message: t.planUnreadable };
  }
  return { ok: true, plan: normalizeActivePlan(body) };
}

export async function createCheckout(
  planId: PaidPlanId,
  fetcher: typeof fetch = fetch,
  locale: Locale = "id",
): Promise<CheckoutResult> {
  const t = FETCH_COPY[locale];
  const res = await fetcher("/api/checkout", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ plan_id: planId }),
  }).catch(() => null);
  if (!res) {
    return { ok: false, message: t.offline };
  }
  if (res.status === 401) {
    return { ok: false, status: 401, message: t.signedOutPay };
  }
  if (res.status === 409) {
    const locked = (await res.json().catch(() => null)) as { code?: string; until?: string } | null;
    if (locked?.code === "flash_locked") {
      return { ok: false, status: 409, message: t.locked(formatPlanDate(locked.until ?? null, locale)) };
    }
  }
  if (res.status === 400 || res.status === 404) {
    return { ok: false, status: res.status, message: t.unknownPlan };
  }
  if (res.status === 503) {
    return { ok: false, status: 503, message: t.sandboxOff };
  }
  if (res.status === 502) {
    return { ok: false, status: 502, message: t.midtransDown };
  }
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (
    !res.ok ||
    !body ||
    typeof body.order_id !== "string" ||
    body.order_id === "" ||
    typeof body.token !== "string" ||
    body.token === "" ||
    typeof body.redirect_url !== "string" ||
    body.redirect_url === ""
  ) {
    return {
      ok: false,
      status: res.status,
      message: t.payFailed,
    };
  }
  return {
    ok: true,
    order: {
      order_id: body.order_id,
      token: body.token,
      redirect_url: body.redirect_url,
    },
  };
}
