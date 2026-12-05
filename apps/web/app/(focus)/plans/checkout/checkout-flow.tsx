"use client";

import billing from "@echocv/shared/billing.json";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { TopBar } from "@/components/top-bar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { estimate, ProgressBar, useElapsed } from "@/components/ui/progress-bar";
import { useLocale } from "@/lib/i18n/client";
import { defineCopy } from "@/lib/i18n/locale";
import {
  createCheckout,
  fetchCurrentPlan,
  findPlan,
  flashLocked,
  formatDurationLength,
  formatPlanDate,
  formatPlanTime,
  hasSubscriptionActivated,
  isMidtransUrl,
  isPaidPlanId,
  localizePlans,
  normalizeActivePlan,
  planName,
  planStatus,
  purchaseTiming,
  snapScriptUrl,
  type ActivePlan,
  type CheckoutOrder,
  type CheckoutStage,
  type PaidPlanId,
  type Plan,
} from "@/lib/plans";

const COPY = defineCopy({
  id: {
    stepsLabel: "Tahap pembayaran",
    step1: "1. Pilih paket",
    step2: "2. Pembayaran",
    step3: "3. Konfirmasi",
    badUrl: "Alamat pembayaran Midtrans tidak valid. Coba lagi sebentar lagi.",
    notActive: "Paket belum aktif. Jika Anda baru saja membayar, tunggu sebentar lalu periksa lagi.",
    note: "Pembayaran",
    noteSandbox: "Pembayaran sandbox",
    sandbox: "Mode sandbox",
    sandboxText: "Transaksi ini memakai Midtrans sandbox untuk uji coba. Tidak ada uang sungguhan yang ditarik.",
    choose: "Pilih paket terlebih dahulu",
    chooseText: "Pilih paket berbayar dulu sebelum melanjutkan pembayaran.",
    backToPlans: "Kembali ke daftar paket",
    summary: "Ringkasan pembayaran",
    summaryText: "Periksa rincian paket sebelum melanjutkan pembayaran di Midtrans.",
    plan: "Paket",
    price: "Harga",
    length: "Masa aktif",
    account: "Akun",
    accountFallback: "Akun EchoCV",
    method: "Metode pembayaran",
    methodValue: "Midtrans (QRIS, virtual account, e-wallet, kartu)",
    methodNoVa: "Midtrans (QRIS, e-wallet, kartu). Virtual account tidak tersedia untuk paket ini.",
    startsQueued: (current: string, start: string, end: string) =>
      `Paket ${current} Anda masih berjalan. Paket baru dimulai setelah itu, pada ${start}, dan berakhir ${end}.`,
    startsUpgrade: (current: string, end: string) =>
      `Paket baru langsung aktif setelah pembayaran terkonfirmasi, dengan kuota sesi baru, sampai ${end}. Sisa paket ${current} Anda berhenti saat itu dan tidak dikembalikan.`,
    startsToday: (length: string) => `Paket dimulai setelah pembayaran terkonfirmasi dan berlaku ${length}.`,
    lockedTitle: "Flash Pass belum bisa dibeli",
    lockedText: (date: string) => `Flash Pass tersedia setelah paket Live atau Pro Anda berakhir pada ${date}.`,
    closed: "Jendela pembayaran ditutup sebelum selesai. Anda dapat membukanya kembali atau menyelesaikan lewat tautan Midtrans.",
    reopen: "Buka lagi jendela pembayaran",
    openMidtrans: "Buka halaman pembayaran Midtrans",
    preparing: "Menyiapkan pembayaran…",
    pay: "Bayar dengan Midtrans",
    waitingBadge: "Menunggu pembayaran",
    waitingTitle: "Menunggu konfirmasi pembayaran",
    waitingText: "Selesaikan pembayaran Anda di Midtrans. Halaman ini memeriksa status aktivasi paket secara otomatis.",
    orderNumber: "Nomor pesanan",
    checkingServer: "Memeriksa konfirmasi dari server…",
    pollStopped: "Pemeriksaan otomatis berhenti sementara. Jika Anda sudah membayar, tekan tombol periksa status di bawah.",
    checking: "Memeriksa status…",
    check: "Periksa status paket",
    backToPlan: "Kembali ke paket",
    paid: "Pembayaran berhasil",
    activeTitle: (name: string) => `Paket ${name} sudah aktif`,
    activeText: "Langganan Anda sudah terkonfirmasi dan siap dipakai untuk latihan wawancara.",
    activePlan: "Paket aktif",
    validUntil: "Berlaku sampai",
    activeWord: "Aktif",
    startPractice: "Mulai latihan",
    seePlans: "Lihat halaman paket",
    activating: "Mengaktifkan paket",
    receivedTitle: "Pembayaran diterima, menunggu konfirmasi server",
    receivedText: (name: string) => `Kami sedang menunggu konfirmasi resmi dari Midtrans untuk mengaktifkan paket ${name}.`,
    slow: "Konfirmasi server membutuhkan waktu sedikit lebih lama. Anda bisa memeriksa status paket kembali atau melihat halaman paket Anda.",
    toPractice: "Ke halaman latihan",
    failedBadge: "Pembayaran gagal",
    failedTitle: "Pembayaran belum berhasil",
    failedText: "Paket Anda tidak berubah dan tidak ada biaya yang ditarik.",
    retry: "Coba bayar lagi",
    other: "Pilih paket lain",
  },
  en: {
    stepsLabel: "Payment steps",
    step1: "1. Choose a plan",
    step2: "2. Payment",
    step3: "3. Confirmation",
    badUrl: "The Midtrans payment address is not valid. Try again in a moment.",
    notActive: "Your plan is not active yet. If you just paid, wait a moment, then check again.",
    note: "Payment",
    noteSandbox: "Sandbox payment",
    sandbox: "Sandbox mode",
    sandboxText: "This transaction uses the Midtrans sandbox for testing. No real money is taken.",
    choose: "Choose a plan first",
    chooseText: "Choose a paid plan before you continue to payment.",
    backToPlans: "Back to the plans",
    summary: "Payment summary",
    summaryText: "Check the plan details before you continue to pay with Midtrans.",
    plan: "Plan",
    price: "Price",
    length: "Active for",
    account: "Account",
    accountFallback: "EchoCV account",
    method: "Payment method",
    methodValue: "Midtrans (QRIS, virtual account, e-wallet, card)",
    methodNoVa: "Midtrans (QRIS, e-wallet, card). Virtual accounts are not available for this plan.",
    startsQueued: (current: string, start: string, end: string) =>
      `Your ${current} plan is still running. The new plan starts after it, on ${start}, and ends on ${end}.`,
    startsUpgrade: (current: string, end: string) =>
      `The new plan starts as soon as the payment is confirmed, with a fresh session quota, until ${end}. The rest of your ${current} plan stops then and is not refunded.`,
    startsToday: (length: string) => `The plan starts once the payment is confirmed and lasts ${length}.`,
    lockedTitle: "The Flash Pass can't be bought yet",
    lockedText: (date: string) => `The Flash Pass is available once your Live or Pro plan ends on ${date}.`,
    closed: "The payment window was closed before it finished. You can open it again or finish through the Midtrans link.",
    reopen: "Open the payment window again",
    openMidtrans: "Open the Midtrans payment page",
    preparing: "Preparing the payment…",
    pay: "Pay with Midtrans",
    waitingBadge: "Waiting for payment",
    waitingTitle: "Waiting for payment confirmation",
    waitingText: "Finish your payment in Midtrans. This page checks the plan activation automatically.",
    orderNumber: "Order number",
    checkingServer: "Checking the server for confirmation…",
    pollStopped: "Automatic checking has paused. If you have already paid, press the check status button below.",
    checking: "Checking status…",
    check: "Check plan status",
    backToPlan: "Back to plans",
    paid: "Payment successful",
    activeTitle: (name: string) => `Your ${name} plan is active`,
    activeText: "Your subscription is confirmed and ready for interview practice.",
    activePlan: "Active plan",
    validUntil: "Valid until",
    activeWord: "Active",
    startPractice: "Start practising",
    seePlans: "See the plans page",
    activating: "Activating the plan",
    receivedTitle: "Payment received, waiting for the server to confirm",
    receivedText: (name: string) => `We are waiting for the official confirmation from Midtrans to activate the ${name} plan.`,
    slow: "The server confirmation is taking a little longer. You can check the plan status again or open your plans page.",
    toPractice: "Go to practice",
    failedBadge: "Payment failed",
    failedTitle: "The payment did not go through",
    failedText: "Your plan has not changed and nothing was charged.",
    retry: "Try paying again",
    other: "Choose another plan",
  },
});

type SnapCallbacks = {
  onSuccess?: () => void;
  onPending?: () => void;
  onError?: () => void;
  onClose?: () => void;
};

declare global {
  interface Window {
    snap?: {
      pay: (token: string, callbacks: SnapCallbacks) => void;
    };
  }
}

const BASELINE_STORAGE_KEY = "echocv-checkout-baseline";

function saveCheckoutBaseline(planId: PaidPlanId, active: ActivePlan) {
  try {
    sessionStorage.setItem(BASELINE_STORAGE_KEY, JSON.stringify({ planId, active }));
  } catch {
  }
}

function readCheckoutBaseline(planId: PaidPlanId): ActivePlan | null {
  try {
    const raw = sessionStorage.getItem(BASELINE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { planId?: unknown; active?: unknown } | null;
    if (!parsed || parsed.planId !== planId || !parsed.active || typeof parsed.active !== "object") {
      return null;
    }
    const candidate = parsed.active as Record<string, unknown>;
    if (candidate.plan_id === "free") return { plan_id: "free", starts_at: null, ends_at: null };
    return normalizeActivePlan(candidate);
  } catch {
    return null;
  }
}

function loadSnapScript(clientKey: string | null, isProduction: boolean): Promise<boolean> {
  if (typeof window === "undefined" || !clientKey) return Promise.resolve(false);
  if (window.snap && typeof window.snap.pay === "function") return Promise.resolve(true);

  const src = snapScriptUrl(isProduction);
  const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
  if (existing?.dataset.loaded === "true") {
    return Promise.resolve(Boolean(window.snap && typeof window.snap.pay === "function"));
  }
  if (existing?.dataset.failed === "true") {
    return Promise.resolve(false);
  }

  return new Promise((resolve) => {
    const script = existing ?? document.createElement("script");
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      script.removeEventListener("load", onLoad);
      script.removeEventListener("error", onError);
      resolve(ok);
    };
    const onLoad = () => {
      script.dataset.loaded = "true";
      finish(Boolean(window.snap && typeof window.snap.pay === "function"));
    };
    const onError = () => {
      script.dataset.failed = "true";
      finish(false);
    };
    const timer = window.setTimeout(() => {
      finish(Boolean(window.snap && typeof window.snap.pay === "function"));
    }, 8000);

    script.addEventListener("load", onLoad);
    script.addEventListener("error", onError);
    if (!existing) {
      script.src = src;
      script.async = true;
      script.setAttribute("data-client-key", clientKey);
      document.head.appendChild(script);
    }
  });
}

function CheckoutSteps({
  hasPlan,
  stage,
  webhookConfirmed,
}: {
  hasPlan: boolean;
  stage: CheckoutStage;
  webhookConfirmed: boolean;
}) {
  const step2Done = hasPlan && stage === "success";
  const step2Active = hasPlan && !step2Done;
  const step3Done = hasPlan && stage === "success" && webhookConfirmed;
  const step3Active = hasPlan && stage === "success" && !webhookConfirmed;
  const t = COPY[useLocale()];

  return (
    <nav aria-label={t.stepsLabel}>
      <ol className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <li>
          <Link
            href="/plans"
            className={`text-body-sm inline-flex min-h-11 w-full items-center gap-2 border-t-2 pt-3 ${
              hasPlan
                ? "border-ink-primary font-medium text-ink-primary hover:text-ink-accent"
                : "border-surface-accent font-semibold text-ink-accent"
            }`}
          >
            {hasPlan && <Image src="/icons/check.svg" alt="" width={16} height={16} />}
            <span>{t.step1}</span>
          </Link>
        </li>
        <li
          aria-current={step2Active ? "step" : undefined}
          className={`text-body-sm flex min-h-11 items-center gap-2 border-t-2 pt-3 ${
            step2Done
              ? "border-ink-primary font-medium text-ink-primary"
              : step2Active
                ? "border-surface-accent font-semibold text-ink-accent"
                : "border-border-default text-ink-tertiary"
          }`}
        >
          {step2Done && <Image src="/icons/check.svg" alt="" width={16} height={16} />}
          <span>{t.step2}</span>
        </li>
        <li
          aria-current={step3Active ? "step" : undefined}
          className={`text-body-sm flex min-h-11 items-center gap-2 border-t-2 pt-3 ${
            step3Done
              ? "border-ink-primary font-medium text-ink-primary"
              : step3Active
                ? "border-surface-accent font-semibold text-ink-accent"
                : "border-border-default text-ink-tertiary"
          }`}
        >
          {step3Done && <Image src="/icons/check.svg" alt="" width={16} height={16} />}
          <span>{t.step3}</span>
        </li>
      </ol>
    </nav>
  );
}

export function CheckoutFlow({
  plans,
  initialActive,
  selectedPlanId,
  initialStage,
  initialOrderId,
  email,
  clientKey,
  isProduction,
}: {
  plans: Plan[];
  initialActive: ActivePlan;
  selectedPlanId: PaidPlanId | null;
  initialStage: CheckoutStage;
  initialOrderId: string | null;
  email: string;
  clientKey: string | null;
  isProduction: boolean;
}) {
  const locale = useLocale();
  const t = COPY[locale];
  const localPlans = localizePlans(plans, locale);
  const selectedPlan = findPlan(localPlans, selectedPlanId);
  const paidPlanId: PaidPlanId | null =
    selectedPlan && isPaidPlanId(selectedPlan.id) ? selectedPlan.id : null;

  const [stage, setStage] = useState<CheckoutStage>(initialStage);
  const [activePlan, setActivePlan] = useState<ActivePlan>(initialActive);
  const [order, setOrder] = useState<CheckoutOrder | null>(null);
  const [orderId, setOrderId] = useState<string | null>(initialOrderId);
  const [loadingCheckout, setLoadingCheckout] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [snapClosed, setSnapClosed] = useState(false);
  const [webhookConfirmed, setWebhookConfirmed] = useState(false);
  const [pollExhausted, setPollExhausted] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const baselineRef = useRef<ActivePlan>(initialActive);
  const waitingForConfirmation =
    Boolean(paidPlanId) && (stage === "pending" || (stage === "success" && !webhookConfirmed && !pollExhausted));
  const elapsedMs = useElapsed(waitingForConfirmation);

  useEffect(() => {
    if (!paidPlanId || initialStage === "review") return;
    const saved = readCheckoutBaseline(paidPlanId);
    if (saved) {
      baselineRef.current = saved;
    }
  }, [paidPlanId, initialStage]);

  useEffect(() => {
    if (!paidPlanId) return;
    const shouldPoll = stage === "pending" || (stage === "success" && !webhookConfirmed);
    if (!shouldPoll || pollExhausted) return;

    const intervalMs = stage === "pending" ? 4000 : 2500;
    const maxAttempts = stage === "pending" ? 30 : 10;
    let cancelled = false;
    let attempts = 0;
    let timerId: number | undefined;

    const runPoll = async () => {
      attempts += 1;
      const result = await fetchCurrentPlan(fetch, locale);
      if (cancelled) return;
      if (result.ok) {
        setActivePlan(result.plan);
        if (hasSubscriptionActivated(result.plan, baselineRef.current, paidPlanId)) {
          setWebhookConfirmed(true);
          setPollExhausted(false);
          setStatusFeedback(null);
          setStage("success");
          return;
        }
      }
      if (attempts >= maxAttempts) {
        setPollExhausted(true);
        return;
      }
      timerId = window.setTimeout(runPoll, intervalMs);
    };

    timerId = window.setTimeout(runPoll, stage === "success" ? 0 : intervalMs);

    return () => {
      cancelled = true;
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, [paidPlanId, stage, webhookConfirmed, pollExhausted, locale]);

  function openSnapPopup(nextOrder: CheckoutOrder): boolean {
    if (!window.snap || typeof window.snap.pay !== "function") return false;
    try {
      window.snap.pay(nextOrder.token, {
        onSuccess: () => {
          setSnapClosed(false);
          setPollExhausted(false);
          setStatusFeedback(null);
          setStage("success");
        },
        onPending: () => {
          setSnapClosed(false);
          setPollExhausted(false);
          setStatusFeedback(null);
          setStage("pending");
        },
        onError: () => {
          setSnapClosed(false);
          setPollExhausted(false);
          setStatusFeedback(null);
          setStage("failed");
        },
        onClose: () => {
          setSnapClosed(true);
        },
      });
      return true;
    } catch {
      return false;
    }
  }

  function fallbackToHostedCheckout(nextOrder: CheckoutOrder) {
    if (!isMidtransUrl(nextOrder.redirect_url)) {
      setErrorMessage(t.badUrl);
      return;
    }
    const popup = window.open(nextOrder.redirect_url, "_blank");
    if (!popup) {
      window.location.href = nextOrder.redirect_url;
      return;
    }
    popup.opener = null;
    setSnapClosed(false);
    setPollExhausted(false);
    setStatusFeedback(null);
    setStage("pending");
  }

  async function handlePay() {
    if (!paidPlanId || loadingCheckout) return;
    if (order) return handleReopenSnap();
    setLoadingCheckout(true);
    setErrorMessage(null);
    setSnapClosed(false);
    setStatusFeedback(null);
    setPollExhausted(false);
    setWebhookConfirmed(false);

    baselineRef.current = activePlan;
    saveCheckoutBaseline(paidPlanId, activePlan);

    const result = await createCheckout(paidPlanId, fetch, locale);
    if (!result.ok) {
      setLoadingCheckout(false);
      setErrorMessage(result.message);
      return;
    }

    setOrder(result.order);
    setOrderId(result.order.order_id);

    const snapReady = await loadSnapScript(clientKey, isProduction);
    setLoadingCheckout(false);

    if (snapReady && openSnapPopup(result.order)) {
      return;
    }
    fallbackToHostedCheckout(result.order);
  }

  async function handleReopenSnap() {
    if (!order) return;
    setErrorMessage(null);
    const snapReady = await loadSnapScript(clientKey, isProduction);
    if (snapReady && openSnapPopup(order)) {
      setSnapClosed(false);
      return;
    }
    fallbackToHostedCheckout(order);
  }

  async function handleManualCheck() {
    if (!paidPlanId || checkingStatus) return;
    setCheckingStatus(true);
    setStatusFeedback(null);
    const result = await fetchCurrentPlan(fetch, locale);
    setCheckingStatus(false);
    if (!result.ok) {
      setStatusFeedback(result.message);
      return;
    }
    setActivePlan(result.plan);
    if (hasSubscriptionActivated(result.plan, baselineRef.current, paidPlanId)) {
      setWebhookConfirmed(true);
      setPollExhausted(false);
      setStatusFeedback(null);
      setStage("success");
      return;
    }
    setStatusFeedback(t.notActive);
  }

  function handleRetry() {
    setErrorMessage(null);
    setSnapClosed(false);
    setStatusFeedback(null);
    setPollExhausted(false);
    setWebhookConfirmed(false);
    setOrder(null);
    setOrderId(null);
    setStage("review");
  }

  const activeName = planName(localPlans, activePlan.plan_id, locale);
  const status = planStatus(activePlan);
  const locked = paidPlanId === "flash" && flashLocked(activePlan);
  const day = (value: string) => `${formatPlanTime(value, locale) ?? ""} WIB`;
  const timing = selectedPlan ? purchaseTiming(activePlan, selectedPlan) : null;
  const startsText =
    timing?.kind === "queued"
      ? t.startsQueued(activeName, day(timing.startsAt), day(timing.endsAt))
      : timing?.kind === "upgrade"
        ? t.startsUpgrade(activeName, day(timing.endsAt))
        : t.startsToday(formatDurationLength(selectedPlan?.durationDays ?? 0, locale));
  const withoutVa = paidPlanId !== null && billing.plansWithoutVirtualAccount.includes(paidPlanId);
  const verifiedRedirectUrl = order && isMidtransUrl(order.redirect_url) ? order.redirect_url : null;

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar note={isProduction ? t.note : t.noteSandbox} language="profile" />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 pt-8 pb-16 md:px-12 md:pt-12">
        <CheckoutSteps hasPlan={Boolean(selectedPlan && paidPlanId)} stage={stage} webhookConfirmed={webhookConfirmed} />

        {!isProduction && (
          <div className="text-body-sm flex flex-wrap items-center gap-3 border-t border-border-default pt-4 text-ink-secondary">
            <Badge tone="neutral">{t.sandbox}</Badge>
            <span>{t.sandboxText}</span>
          </div>
        )}

        {!selectedPlan || !paidPlanId ? (
          <section className="flex flex-col gap-6 border-t border-ink-primary pt-6">
            <h1 className="text-h1">{t.choose}</h1>
            <p className="text-body text-ink-secondary">{t.chooseText}</p>
            <div>
              <Link href="/plans" className={buttonVariants()}>
                {t.backToPlans}
              </Link>
            </div>
          </section>
        ) : stage === "review" ? (
          <section className="flex flex-col gap-6 border-t border-ink-primary pt-6">
            <header className="flex flex-col gap-2">
              <h1 className="text-h1">{t.summary}</h1>
              <p className="text-body text-ink-secondary">{t.summaryText}</p>
            </header>

            <dl className="border-t border-border-default">
              <div className="flex flex-col gap-1 border-b border-border-default py-4 sm:flex-row sm:items-baseline sm:justify-between">
                <dt className="text-label text-ink-secondary">{t.plan}</dt>
                <dd className="text-body font-medium text-ink-primary">{selectedPlan.name}</dd>
              </div>
              <div className="flex flex-col gap-1 border-b border-border-default py-4 sm:flex-row sm:items-baseline sm:justify-between">
                <dt className="text-label text-ink-secondary">{t.price}</dt>
                <dd className="flex flex-wrap items-baseline gap-2">
                  <span className="font-display text-[28px] leading-[34px] tabular-nums text-ink-primary">
                    {selectedPlan.price}
                  </span>
                  <span className="text-body-sm text-ink-secondary">{selectedPlan.period}</span>
                </dd>
              </div>
              <div className="flex flex-col gap-1 border-b border-border-default py-4 sm:flex-row sm:items-baseline sm:justify-between">
                <dt className="text-label text-ink-secondary">{t.length}</dt>
                <dd className="text-body text-ink-primary">
                  {selectedPlan.durationDays ? formatDurationLength(selectedPlan.durationDays, locale) : selectedPlan.period}
                </dd>
              </div>
              <div className="flex flex-col gap-1 border-b border-border-default py-4 sm:flex-row sm:items-baseline sm:justify-between">
                <dt className="text-label text-ink-secondary">{t.account}</dt>
                <dd className="text-body break-all text-ink-primary">{email || t.accountFallback}</dd>
              </div>
              <div className="flex flex-col gap-1 border-b border-border-default py-4 sm:flex-row sm:items-baseline sm:justify-between">
                <dt className="text-label text-ink-secondary">{t.method}</dt>
                <dd className="text-body text-ink-primary">{withoutVa ? t.methodNoVa : t.methodValue}</dd>
              </div>
            </dl>

            {locked ? (
              <div role="alert" className="text-body-sm flex flex-col gap-1 bg-danger-bg px-4 py-3">
                <span className="font-semibold">{t.lockedTitle}</span>
                <span>{t.lockedText(formatPlanDate(activePlan.flash_locked_until ?? null, locale) ?? "")}</span>
              </div>
            ) : (
              <p className="text-body-sm border-l-2 border-surface-accent bg-surface-accent-subtle px-4 py-3 text-ink-primary">
                {startsText}
              </p>
            )}

            {errorMessage && (
              <div role="alert" className="text-body-sm flex items-start gap-3 bg-danger-bg px-4 py-3 text-ink-danger">
                <Image src="/icons/badge-danger.svg" alt="" width={18} height={18} className="mt-0.5 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {snapClosed && (
              <div role="status" className="text-body-sm flex flex-col gap-3 border-t border-border-default pt-4 text-ink-secondary">
                <p>{t.closed}</p>
                <div className="flex flex-wrap items-center gap-3">
                  {order && clientKey && (
                    <button
                      type="button"
                      onClick={handleReopenSnap}
                      className={buttonVariants({ variant: "outline" })}
                    >
                      {t.reopen}
                    </button>
                  )}
                  {verifiedRedirectUrl && (
                    <a
                      href={verifiedRedirectUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonVariants({ variant: "outline" })}
                    >
                      {t.openMidtrans}
                    </a>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                disabled={loadingCheckout || locked}
                onClick={handlePay}

                className={buttonVariants()}
              >
                {loadingCheckout ? t.preparing : t.pay}
                <Image src="/icons/arrow-right.svg" alt="" width={20} height={20} />
              </button>
              <Link href="/plans" className={buttonVariants({ variant: "outline" })}>
                {t.backToPlans}
              </Link>
            </div>
          </section>
        ) : stage === "pending" ? (
          <section className="flex flex-col gap-6 border-t border-ink-primary pt-6">
            <div className="flex flex-col items-start gap-3">
              <Badge tone="warning">{t.waitingBadge}</Badge>
              <h1 className="text-h1">{t.waitingTitle}</h1>
              <p className="text-body text-ink-secondary">{t.waitingText}</p>
            </div>

            {orderId && (
              <p className="text-body-sm text-ink-secondary">
                {t.orderNumber}:{" "}
                <span className="font-mono break-all text-ink-primary">{orderId}</span>
              </p>
            )}

            {!pollExhausted ? (
              <div className="flex flex-col gap-2">
                <ProgressBar label={t.waitingTitle} value={estimate(elapsedMs, 60_000)} />
                <p role="status" className="text-body-sm text-ink-secondary">
                  {t.checkingServer}
                </p>
              </div>
            ) : (
              <p role="status" className="text-body-sm text-ink-secondary">
                {t.pollStopped}
              </p>
            )}

            {statusFeedback && (
              <p role="status" className="text-body-sm text-ink-secondary">
                {statusFeedback}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                disabled={checkingStatus}
                onClick={handleManualCheck}
                className={buttonVariants()}
              >
                {checkingStatus ? t.checking : t.check}
              </button>
              {verifiedRedirectUrl && (
                <a
                  href={verifiedRedirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonVariants({ variant: "outline" })}
                >
                  {t.openMidtrans}
                </a>
              )}
              <Link href="/plans" className={buttonVariants({ variant: "outline" })}>
                {t.backToPlan}
              </Link>
            </div>
          </section>
        ) : stage === "success" ? (
          webhookConfirmed ? (
            <section className="flex flex-col gap-6 border-t border-ink-primary pt-6">
              <div className="flex flex-col items-start gap-3">
                <Badge tone="success">{t.paid}</Badge>
                <h1 className="text-h1">{t.activeTitle(selectedPlan.name)}</h1>
                <p className="text-body text-ink-secondary">{t.activeText}</p>
              </div>

              <dl className="border-t border-border-default">
                <div className="flex flex-col gap-1 border-b border-border-default py-4 sm:flex-row sm:items-baseline sm:justify-between">
                  <dt className="text-label text-ink-secondary">{t.activePlan}</dt>
                  <dd className="text-body font-medium text-ink-primary">{selectedPlan.name}</dd>
                </div>
                <div className="flex flex-col gap-1 border-b border-border-default py-4 sm:flex-row sm:items-baseline sm:justify-between">
                  <dt className="text-label text-ink-secondary">{t.validUntil}</dt>
                  <dd className="text-body text-ink-primary">{formatPlanDate(status.chainEndsAt, locale) ?? t.activeWord}</dd>
                </div>
                {orderId && (
                  <div className="flex flex-col gap-1 border-b border-border-default py-4 sm:flex-row sm:items-baseline sm:justify-between">
                    <dt className="text-label text-ink-secondary">{t.orderNumber}</dt>
                    <dd className="text-body-sm font-mono break-all text-ink-primary">{orderId}</dd>
                  </div>
                )}
              </dl>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link href="/practice" className={buttonVariants()}>
                  {t.startPractice}
                  <Image src="/icons/arrow-right.svg" alt="" width={20} height={20} />
                </Link>
                <Link href="/plans" className={buttonVariants({ variant: "outline" })}>
                  {t.seePlans}
                </Link>
              </div>
            </section>
          ) : (
            <section className="flex flex-col gap-6 border-t border-ink-primary pt-6">
              <div className="flex flex-col items-start gap-3">
                <Badge tone="accent">{t.activating}</Badge>
                <h1 className="text-h1">{t.receivedTitle}</h1>
              </div>

              {!pollExhausted ? (
                <div className="flex flex-col gap-3">
                  <p className="text-body text-ink-secondary">
                    {t.receivedText(selectedPlan.name)}
                  </p>
                  <ProgressBar label={t.activating} value={estimate(elapsedMs, 15_000)} />
                </div>
              ) : (
                <p role="status" className="text-body text-ink-secondary">
                  {t.slow}
                </p>
              )}

              {orderId && (
                <p className="text-body-sm text-ink-secondary">
                  {t.orderNumber}:{" "}
                  <span className="font-mono break-all text-ink-primary">{orderId}</span>
                </p>
              )}

              {statusFeedback && (
                <p role="status" className="text-body-sm text-ink-secondary">
                  {statusFeedback}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  disabled={checkingStatus}
                  onClick={handleManualCheck}
                  className={buttonVariants()}
                >
                  {checkingStatus ? t.checking : t.check}
                </button>
                <Link href="/plans" className={buttonVariants({ variant: "outline" })}>
                  {t.seePlans}
                </Link>
                {pollExhausted && (
                  <Link href="/practice" className={buttonVariants({ variant: "outline" })}>
                    {t.toPractice}
                  </Link>
                )}
              </div>
            </section>
          )
        ) : (
          <section className="flex flex-col gap-6 border-t border-ink-primary pt-6">
            <div className="flex flex-col items-start gap-3">
              <Badge tone="danger">{t.failedBadge}</Badge>
              <h1 className="text-h1">{t.failedTitle}</h1>
              <p className="text-body text-ink-secondary">{t.failedText}</p>
            </div>

            {orderId && (
              <p className="text-body-sm text-ink-secondary">
                {t.orderNumber}:{" "}
                <span className="font-mono break-all text-ink-primary">{orderId}</span>
              </p>
            )}

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button type="button" onClick={handleRetry} className={buttonVariants()}>
                {t.retry}
              </button>
              <Link href="/plans" className={buttonVariants({ variant: "outline" })}>
                {t.other}
              </Link>

            </div>
          </section>
        )}
      </main>
    </div>
  );
}
