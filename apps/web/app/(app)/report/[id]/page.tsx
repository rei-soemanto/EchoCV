import Link from "next/link";
import { notFound } from "next/navigation";

import { PlaceholderPage } from "@/components/placeholder-page";
import { buttonVariants } from "@/components/ui/button";
import { isUuid } from "@/lib/db/uploads";
import { getLocale } from "@/lib/i18n/server";
import { fillerTarget } from "@/lib/report/view";
import type { Band } from "@/lib/scoring/score";
import { createClient } from "@/lib/supabase/server";

import { SessionReport } from "./session-report";

const COPY = {
  id: {
    title: "Laporan sesi",
    levels: { internship: "Magang", fresh_graduate: "Fresh graduate", junior: "Junior", mid_level: "Menengah" } as Record<string, string>,
    sets: { general: "Umum", behavioral: "Perilaku (STAR)", role_specific: "Teknis sesuai peran" } as Record<string, string>,
    setWord: "set",
    unfinished: "Sesi belum selesai",
    unfinishedText: "Laporan dibuat setelah semua pertanyaan dijawab.",
    resume: "Lanjutkan sesi",
    dateLocale: "id-ID",
  },
  en: {
    title: "Session report",
    levels: { internship: "Internship", fresh_graduate: "Fresh graduate", junior: "Junior", mid_level: "Mid level" } as Record<string, string>,
    sets: { general: "General", behavioral: "Behavioural (STAR)", role_specific: "Role-specific technical" } as Record<string, string>,
    setWord: "set",
    unfinished: "This session is not finished",
    unfinishedText: "The report is built once every question has been answered.",
    resume: "Continue the session",
    dateLocale: "en-GB",
  },
};

export async function generateMetadata() {
  return { title: `${COPY[await getLocale()].title} · EchoCV` };
}

export default async function ReportPage(props: PageProps<"/report/[id]">) {
  const { id } = await props.params;
  if (!isUuid(id)) notFound();

  const supabase = await createClient();
  const { data: session } = await supabase
    .from("practice_sessions")
    .select("id, role, level, question_set, language, mode, status, created_at")
    .eq("id", id)
    .maybeSingle();
  if (!session) notFound();
  const t = COPY[await getLocale()];

  if (session.status === "in_progress") {
    return (
      <PlaceholderPage title={t.unfinished} description={t.unfinishedText}>
        <Link
          href={session.mode === "live" ? `/practice/room?session=${id}` : `/upload?session=${id}`}
          className={buttonVariants({ className: "w-fit" })}
        >
          {t.resume}
        </Link>
      </PlaceholderPage>
    );
  }

  const { data: bands } = await supabase.from("scoring_bands").select("*").eq("dimension", "fillers");

  const started = new Date(session.created_at);
  const date = started.toLocaleDateString(t.dateLocale, { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Jakarta" });
  const time = started.toLocaleTimeString(t.dateLocale, { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
  const set = t.sets[session.question_set] ?? session.question_set;

  return (
    <SessionReport
      sessionId={id}
      fillerTarget={fillerTarget((bands ?? []) as Band[], session.language)}
      lessPrecise={session.mode === "upload"}
      title={`${t.title}, ${date}`}
      subtitle={`${session.role}, ${t.levels[session.level] ?? session.level}, ${t.setWord} ${set}, ${time.replace(".", ":")}`}
    />
  );
}
