import Link from "next/link";

import { SessionTable } from "@/components/session-table";
import { buttonVariants } from "@/components/ui/button";
import { loadHistory } from "@/lib/db/history";
import { getLocale } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

const COPY = {
  id: {
    title: "Riwayat sesi",
    lead: "Semua sesi latihan Anda, yang terbaru di atas.",
    empty: "Belum ada sesi latihan.",
    first: "Mulai latihan pertama",
  },
  en: {
    title: "Session history",
    lead: "All your practice sessions, newest first.",
    empty: "No practice sessions yet.",
    first: "Start your first practice",
  },
};

export async function generateMetadata() {
  return { title: `${COPY[await getLocale()].title} · EchoCV` };
}

export default async function HistoryPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const history = auth.user ? await loadHistory(supabase, auth.user.id, 100) : null;
  if (!history) throw new Error("Could not load the practice history.");
  const locale = await getLocale();
  const t = COPY[locale];

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-h1">{t.title}</h1>
        <p className="text-body text-ink-secondary">{t.lead}</p>
      </header>
      {history.sessions.length ? (
        <SessionTable sessions={history.sessions} locale={locale} />
      ) : (
        <div className="flex flex-col items-start gap-4">
          <p className="text-body text-ink-secondary">{t.empty}</p>
          <Link href="/practice" className={buttonVariants()}>
            {t.first}
          </Link>
        </div>
      )}
    </div>
  );
}
