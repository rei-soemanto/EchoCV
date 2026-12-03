import rubric from "@echocv/shared/rubric.json";
import Link from "next/link";

import { Sparkline } from "@/components/sparkline";
import { buttonVariants } from "@/components/ui/button";
import { loadHistory } from "@/lib/db/history";
import { getLocale } from "@/lib/i18n/server";
import { decimal } from "@/lib/report/view";
import { createClient } from "@/lib/supabase/server";

const COPY = {
  id: {
    title: "Kemajuan",
    lead: "Skor latihan Anda dari sesi ke sesi, dan rata-rata setiap aspek.",
    empty: "Kemajuan tampil setelah sesi pertama Anda punya laporan.",
    start: "Mulai latihan",
    score: "Skor latihan",
    oneMore: "Satu sesi lagi untuk melihat perubahan.",
    up: (points: string) => `Naik ${points} poin sejak sesi pertama.`,
    down: (points: string) => `Turun ${points} poin sejak sesi pertama. Satu sesi yang sulit itu wajar.`,
    aspects: "Setiap aspek dari waktu ke waktu",
    aspectsLead: "Garis menunjukkan skor aspek di setiap sesi, dari yang pertama sampai yang terakhir.",
    firstToLatest: (first: string, latest: string) => `${first} → ${latest}`,
    aspectChange: (change: number | null, points: string) =>
      change === null ? "satu sesi" : change > 0 ? `naik ${points}` : change < 0 ? `turun ${points}` : "tetap",
    feedbackOnly: "umpan balik",
    averages: "Rata-rata per aspek",
    smile: "Senyum hanya umpan balik dan tidak dihitung dalam skor latihan.",
    dateLocale: "id-ID",
  },
  en: {
    title: "Progress",
    lead: "Your practice score from session to session, and the average of each aspect.",
    empty: "Your progress appears once your first session has a report.",
    start: "Start practising",
    score: "Practice score",
    oneMore: "One more session to see a change.",
    up: (points: string) => `Up ${points} points since your first session.`,
    down: (points: string) => `Down ${points} points since your first session. One hard session is normal.`,
    aspects: "Each aspect over time",
    aspectsLead: "Each line shows an aspect's score in every session, from your first to your latest.",
    firstToLatest: (first: string, latest: string) => `${first} → ${latest}`,
    aspectChange: (change: number | null, points: string) =>
      change === null ? "one session" : change > 0 ? `up ${points}` : change < 0 ? `down ${points}` : "no change",
    feedbackOnly: "feedback only",
    averages: "Average per aspect",
    smile: "Smile is feedback only and never counts in the practice score.",
    dateLocale: "en-GB",
  },
};

export async function generateMetadata() {
  return { title: `${COPY[await getLocale()].title} · EchoCV` };
}

function Bar({ label, score }: { label: string; score: number }) {
  return (
    <li className="grid grid-cols-[minmax(0,10rem)_1fr_3rem] items-center gap-4 sm:grid-cols-[14rem_1fr_3rem]">
      <span className="text-body-sm truncate">{label}</span>
      <span className="h-3 overflow-hidden rounded-full bg-border-default" aria-hidden="true">
        <span className="block h-full rounded-full bg-surface-accent" style={{ width: `${score}%` }} />
      </span>
      <span className="text-body-sm text-right font-mono">{decimal(score)}</span>
    </li>
  );
}

export default async function ProgressPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const history = auth.user ? await loadHistory(supabase, auth.user.id, 100) : null;
  if (!history) throw new Error("Could not load the practice history.");
  const points = history.trends.overall;
  const locale = await getLocale();
  const t = COPY[locale];
  const date = new Intl.DateTimeFormat(t.dateLocale, { day: "numeric", month: "short", timeZone: "Asia/Jakarta" });

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-h1">{t.title}</h1>
        <p className="text-body text-ink-secondary">{t.lead}</p>
      </header>

      {points.length === 0 ? (
        <div className="flex flex-col items-start gap-4">
          <p className="text-body text-ink-secondary">{t.empty}</p>
          <Link href="/practice" className={buttonVariants()}>
            {t.start}
          </Link>
        </div>
      ) : (
        <>
          <section className="flex flex-col gap-4 border-t border-ink-primary pt-6">
            <h2 className="text-h2">{t.score}</h2>
            <p className="text-body text-ink-secondary">
              {history.change === null
                ? t.oneMore
                : history.change >= 0
                  ? t.up(decimal(history.change))
                  : t.down(decimal(-history.change))}
            </p>
            <ol className="flex flex-col gap-3">
              {points.map((point, i) => (
                <Bar key={point.session_id} label={`${i + 1}. ${date.format(new Date(point.at))}`} score={point.score} />
              ))}
            </ol>
          </section>

          <section className="flex flex-col gap-4 border-t border-border-default pt-6">
            <h2 className="text-h2">{t.aspects}</h2>
            <p className="text-body-sm text-ink-secondary">{t.aspectsLead}</p>
            <ul className="flex flex-col">
              {history.aspects.map((aspect) => (
                <li
                  key={aspect.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-b border-border-default py-3 sm:grid-cols-[14rem_120px_1fr_auto]"
                >
                  <span className="text-body-sm truncate">
                    {aspect.label[locale]}
                    {aspect.weight === 0 && <span className="text-ink-secondary"> · {t.feedbackOnly}</span>}
                  </span>
                  <Sparkline values={aspect.scores} className="hidden text-ink-primary sm:block" />
                  <span className="text-body-sm font-mono text-ink-secondary sm:text-left">
                    {t.firstToLatest(decimal(aspect.first), decimal(aspect.latest))}
                  </span>
                  <span
                    className={`text-body-sm text-right ${
                      aspect.change !== null && aspect.change < 0 ? "text-ink-warning" : "text-ink-secondary"
                    }`}
                  >
                    {t.aspectChange(aspect.change, decimal(Math.abs(aspect.change ?? 0)))}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="flex flex-col gap-4 border-t border-border-default pt-6">
            <h2 className="text-h2">{t.averages}</h2>
            <ol className="flex flex-col gap-3">
              {rubric.dimensions
                .filter((d) => history.averages[d.id] !== undefined)
                .map((d) => (
                  <Bar key={d.id} label={d.label[locale]} score={history.averages[d.id]} />
                ))}
            </ol>
            <p className="text-body-sm text-ink-secondary">{t.smile}</p>
          </section>
        </>
      )}
    </div>
  );
}
