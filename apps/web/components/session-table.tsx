import Link from "next/link";

import { Badge, type BadgeTone } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import type { History } from "@/lib/db/history";
import { defineCopy, type Locale } from "@/lib/i18n/locale";

type Session = History["sessions"][number];

const COPY = defineCopy({
  id: {
    running: "Berjalan",
    resume: "Lanjutkan",
    noReport: "Laporan belum ada",
    makeReport: "Buat laporan",
    finished: "Selesai",
    viewReport: "Lihat laporan",
    failed: "Gagal",
    expired: "Kedaluwarsa",
    cancelled: "Dibatalkan",
    again: "Latihan lagi",
    date: "Tanggal",
    role: "Peran",
    mode: "Mode",
    score: "Skor",
    status: "Status",
    action: "Aksi",
    upload: "Unggah",
    noScore: "Tidak ada skor",
    dateLocale: "id-ID",
  },
  en: {
    running: "In progress",
    resume: "Continue",
    noReport: "No report yet",
    makeReport: "Build report",
    finished: "Finished",
    viewReport: "View report",
    failed: "Failed",
    expired: "Expired",
    cancelled: "Cancelled",
    again: "Practise again",
    date: "Date",
    role: "Role",
    mode: "Mode",
    score: "Score",
    status: "Status",
    action: "Action",
    upload: "Upload",
    noScore: "No score",
    dateLocale: "en-GB",
  },
});

export function sessionRow(
  session: Session,
  locale: Locale = "id",
): { tone: BadgeTone; label: string; action: string; href: string } {
  const t = COPY[locale];
  if (session.status === "in_progress") {
    const href = session.mode === "live" ? `/practice/check?session=${session.id}` : `/upload?session=${session.id}`;
    return { tone: "accent", label: t.running, action: t.resume, href };
  }
  if (session.status === "finished") {
    return session.overall_score === null
      ? { tone: "warning", label: t.noReport, action: t.makeReport, href: `/report/${session.id}` }
      : { tone: "success", label: t.finished, action: t.viewReport, href: `/report/${session.id}` };
  }
  const label = session.status === "failed" ? t.failed : session.status === "expired" ? t.expired : t.cancelled;
  return { tone: session.status === "failed" ? "danger" : "neutral", label, action: t.again, href: "/practice" };
}

export function SessionTable({ sessions, locale = "id" }: { sessions: Session[]; locale?: Locale }) {
  const t = COPY[locale];
  const date = new Intl.DateTimeFormat(t.dateLocale, { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-left">
        <thead className="border-b border-border-strong bg-surface-subtle">
          <tr className="text-label text-ink-secondary">
            <th className="px-3 py-2 font-semibold">{t.date}</th>
            <th className="py-2 font-semibold">{t.role}</th>
            <th className="py-2 font-semibold">{t.mode}</th>
            <th className="py-2 font-semibold">{t.score}</th>
            <th className="py-2 font-semibold">{t.status}</th>
            <th className="py-2">
              <span className="sr-only">{t.action}</span>
            </th>
          </tr>
        </thead>
        <tbody className="text-body-sm">
          {sessions.map((session) => {
            const row = sessionRow(session, locale);
            return (
              <tr key={session.id} className="border-t border-border-default">
                <td className="py-4 pr-3 pl-3">{date.format(new Date(session.created_at))}</td>
                <td className="py-4">{session.role}</td>
                <td className="py-4">{session.mode === "live" ? "Live" : t.upload}</td>
                <td className="text-h2 py-4 font-medium">
                  {session.overall_score ?? <span className="sr-only">{t.noScore}</span>}
                </td>
                <td className="py-4">
                  <Badge tone={row.tone}>{row.label}</Badge>
                </td>
                <td className="py-4 pr-3 text-right">
                  <Link href={row.href} className={buttonVariants({ variant: "link", size: "text" })}>
                    {row.action}
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
