import Image from "next/image";
import Link from "next/link";

import { PlanUsageSummary } from "@/components/plan-usage";
import { SessionTable } from "@/components/session-table";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { requireProfile } from "@/lib/db/current-profile";
import { loadHistory } from "@/lib/db/history";
import { loadPlanUsage } from "@/lib/db/plan-state";
import {
  failureReasonMessage,
  parseFailureReason,
  summarizeRecentUploads,
  type RecentUpload,
} from "@/lib/practice/video-upload";
import { getLocale } from "@/lib/i18n/server";
import { localizePlans, planName, PLANS } from "@/lib/plans";
import { decimal, nextSteps } from "@/lib/report/view";
import { createClient } from "@/lib/supabase/server";

const COPY = {
  id: {
    title: "Beranda",
    welcomeBack: (name: string) => `Selamat datang kembali, ${name}`,
    welcome: (name: string) => `Selamat datang, ${name}`,
    leadBack: "Lihat apa yang berubah sejak latihan pertama, lalu latih satu hal berikutnya.",
    lead: "Mulai dengan satu latihan singkat. Laporan pertama Anda muncul di sini.",
    newPractice: "Mulai latihan baru",
    quick: "Latihan cepat: perkenalkan diri",
    lastScore: "Skor latihan terakhir",
    outOf: "dari 100",
    change: "Perubahan sejak sesi pertama",
    needTwo: "perlu dua sesi",
    points: "poin",
    withReport: "Sesi dengan laporan",
    sessions: "sesi",
    video: "Analisis video",
    analysing: "Dianalisis",
    failed: "Gagal",
    openUpload: "Buka unggahan",
    next: "Fokus berikutnya",
    weakest: (score: string) => `Ini aspek dengan rata-rata terendah Anda (${score} dari 100).`,
    practiseNow: "Latih sekarang",
    recent: "Sesi terakhir",
    all: "Lihat semua sesi",
    none: "Belum ada sesi latihan.",
    usage: (plan: string) => `Kuota paket ${plan}`,
  },
  en: {
    title: "Home",
    welcomeBack: (name: string) => `Welcome back, ${name}`,
    welcome: (name: string) => `Welcome, ${name}`,
    leadBack: "See what changed since your first practice, then work on one next thing.",
    lead: "Start with one short practice. Your first report will appear here.",
    newPractice: "Start a new practice",
    quick: "Quick practice: introduce yourself",
    lastScore: "Latest practice score",
    outOf: "out of 100",
    change: "Change since your first session",
    needTwo: "needs two sessions",
    points: "points",
    withReport: "Sessions with a report",
    sessions: "sessions",
    video: "Video analyses",
    analysing: "Analysing",
    failed: "Failed",
    openUpload: "Open upload",
    next: "Next focus",
    weakest: (score: string) => `This is your lowest-scoring aspect on average (${score} out of 100).`,
    practiseNow: "Practise now",
    recent: "Recent sessions",
    all: "See all sessions",
    none: "No practice sessions yet.",
    usage: (plan: string) => `${plan} plan quota`,
  },
};

export async function generateMetadata() {
  return { title: `${COPY[await getLocale()].title} · EchoCV` };
}

type UploadRow = {
  id: string;
  answer_id: string;
  storage_path: string;
  status: string;
  failure_reason: string | null;
  created_at: string;
};

function Stat({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="flex flex-col gap-1 border-t border-ink-primary pt-4">
      <dt className="text-body-sm text-ink-secondary">{label}</dt>
      <dd className="flex items-baseline gap-2">
        <span className="text-number">{value}</span>
        <span className="text-body-sm text-ink-secondary">{unit}</span>
      </dd>
    </div>
  );
}

export default async function DashboardPage() {
  const account = await requireProfile();
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const [history, uploadsResult, usage] = auth.user
    ? await Promise.all([
        loadHistory(supabase, auth.user.id, 20),
        supabase
          .from("uploads")
          .select("id, answer_id, storage_path, status, failure_reason, created_at")
          .eq("kind", "video")
          .in("status", ["processing", "failed"])
          .order("created_at", { ascending: false })
          .limit(10),
        loadPlanUsage(supabase),
      ])
    : [null, { data: [] }, null];
  if (!history) throw new Error("Could not load the practice history.");

  const recentUploads: RecentUpload[] = ((uploadsResult.data ?? []) as UploadRow[])
    .map((row) => ({
      upload_id: row.id,
      answer_id: row.answer_id,
      session_id: row.storage_path.split("/")[1] ?? "",
      status: row.status,
      failure_reason: parseFailureReason(row.failure_reason),
      created_at: row.created_at,
    }))
    .filter((row) => row.session_id.length > 0);
  const openSessions = new Map(history.sessions.filter((s) => s.status === "in_progress").map((s) => [s.id, s]));
  const videoAnalyses = summarizeRecentUploads(recentUploads)
    .filter((item) => (item.status === "processing" || item.status === "failed") && openSessions.has(item.sessionId))
    .map((item) => ({ ...item, role: openSessions.get(item.sessionId)!.role }));

  const latest = history.trends.overall.at(-1);
  const finished = history.sessions.filter((s) => s.overall_score !== null).length;
  const firstName = account.fullName.split(" ")[0];
  const weakest = history.weakest;
  const locale = await getLocale();
  const t = COPY[locale];

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-h1">{finished ? t.welcomeBack(firstName) : t.welcome(firstName)}</h1>
        <p className="text-body text-ink-secondary">{finished ? t.leadBack : t.lead}</p>
      </header>

      <div className="flex flex-wrap items-center gap-4">
        <Link href="/practice" className={buttonVariants()}>
          <Image src="/icons/arrow-right.svg" alt="" width={20} height={20} />
          {t.newPractice}
        </Link>
        <Link href="/practice?quick=1" className={buttonVariants({ variant: "link", size: "text" })}>
          {t.quick}
        </Link>
      </div>

      {usage && (
        <section className="flex flex-col gap-4 border-t border-ink-primary pt-6">
          <h2 className="text-h2">{t.usage(planName(localizePlans(PLANS, locale), usage.plan_id, locale))}</h2>
          <PlanUsageSummary usage={usage} locale={locale} title={false} plansLink />
        </section>
      )}

      {latest && (
        <dl className="grid gap-10 sm:grid-cols-3">
          <Stat label={t.lastScore} value={decimal(latest.score)} unit={t.outOf} />
          <Stat
            label={t.change}
            value={history.change === null ? "–" : `${history.change > 0 ? "+" : ""}${decimal(history.change)}`}
            unit={history.change === null ? t.needTwo : t.points}
          />
          <Stat label={t.withReport} value={String(finished)} unit={t.sessions} />
        </dl>
      )}

      {videoAnalyses.length > 0 && (
        <section className="flex flex-col gap-4 border-t border-ink-primary pt-6">
          <h2 className="text-h2">{t.video}</h2>
          <ul className="flex flex-col">
            {videoAnalyses.map((item) => (
              <li
                key={item.sessionId}
                className="flex flex-wrap items-start justify-between gap-4 border-b border-border-default py-4 last:border-b-0 last:pb-0"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="text-h3">{item.role}</h3>
                    <Badge tone={item.status === "processing" ? "accent" : "danger"}>
                      {item.status === "processing" ? t.analysing : t.failed}
                    </Badge>
                  </div>
                  {item.status === "failed" && (
                    <p className="text-body-sm text-ink-danger">{failureReasonMessage(item.failureReason, locale)}</p>
                  )}
                </div>
                <Link href={`/upload?session=${item.sessionId}`} className={buttonVariants({ variant: "outline" })}>
                  {t.openUpload}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {weakest && (
        <section className="flex flex-col gap-4 border-t border-ink-primary pt-6">
          <h2 className="text-h2">{t.next}</h2>
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="flex max-w-2xl flex-1 flex-col gap-2">
              <h3 className="text-h3">{weakest.label[locale]}</h3>
              <p className="text-body text-ink-secondary">
                {t.weakest(decimal(weakest.score))} {nextSteps(locale)[weakest.id]}
              </p>
            </div>
            <Link href="/practice" className={buttonVariants({ variant: "outline" })}>
              {t.practiseNow}
            </Link>
          </div>
        </section>
      )}

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 className="text-h2">{t.recent}</h2>
          {history.sessions.length > 5 && (
            <Link href="/history" className={buttonVariants({ variant: "link", size: "text" })}>
              {t.all}
            </Link>
          )}
        </div>
        {history.sessions.length ? (
          <SessionTable sessions={history.sessions.slice(0, 5)} locale={locale} />
        ) : (
          <p className="text-body text-ink-secondary">{t.none}</p>

        )}
      </section>
    </div>
  );
}
