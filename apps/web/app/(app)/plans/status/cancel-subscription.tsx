"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { useLocale } from "@/lib/i18n/client";
import { defineCopy } from "@/lib/i18n/locale";
import { cancelSubscription, formatPlanDate } from "@/lib/plans";

const COPY = defineCopy({
  id: {
    open: "Batalkan langganan",
    title: "Batalkan langganan?",
    text: (date: string) =>
      `Paket tetap berjalan sampai ${date}, lalu langsung berakhir tanpa masa tenggang. Pembatalan tidak bisa diurungkan dan tidak ada pengembalian dana. Anda tetap bisa membeli paket lagi kapan saja.`,
    confirm: "Ya, batalkan",
    keep: "Tetap berlangganan",
    busy: "Membatalkan…",
  },
  en: {
    open: "Cancel subscription",
    title: "Cancel your subscription?",
    text: (date: string) =>
      `Your plan keeps running until ${date}, then ends right away with no grace period. Cancelling can't be undone and nothing is refunded. You can still buy a plan again at any time.`,
    confirm: "Yes, cancel",
    keep: "Keep subscription",
    busy: "Cancelling…",
  },
});

export function CancelSubscription({ endsAt }: { endsAt: string }) {
  const locale = useLocale();
  const t = COPY[locale];
  const router = useRouter();
  const [state, setState] = useState<"closed" | "open" | "busy">("closed");
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    setState("busy");
    setError(null);
    const result = await cancelSubscription(fetch, locale);
    if (!result.ok) {
      setState("open");
      setError(result.message);
      return;
    }
    setState("closed");
    router.refresh();
  }

  if (state === "closed") {
    return (
      <button
        type="button"
        onClick={() => setState("open")}
        className={buttonVariants({ variant: "link", size: "text", className: "w-fit text-ink-danger" })}
      >
        {t.open}
      </button>
    );
  }

  return (
    <div role="alertdialog" aria-labelledby="cancel-title" className="flex flex-col gap-3 bg-danger-bg px-4 py-4">
      <p id="cancel-title" className="text-body font-semibold">
        {t.title}
      </p>
      <p className="text-body-sm">{t.text(formatPlanDate(endsAt, locale) ?? endsAt)}</p>
      {error && (
        <p role="alert" className="text-body-sm text-ink-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          disabled={state === "busy"}
          onClick={cancel}
          className={buttonVariants({ variant: "destructive" })}
        >
          {state === "busy" ? t.busy : t.confirm}
        </button>
        <button
          type="button"
          disabled={state === "busy"}
          onClick={() => setState("closed")}
          className={buttonVariants({ variant: "link", size: "text" })}
        >
          {t.keep}
        </button>
      </div>
    </div>
  );
}
