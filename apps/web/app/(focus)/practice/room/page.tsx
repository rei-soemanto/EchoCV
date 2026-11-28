import Link from "next/link";
import { redirect } from "next/navigation";

import { PlaceholderPage } from "@/components/placeholder-page";
import { TopBar } from "@/components/top-bar";
import { buttonVariants } from "@/components/ui/button";
import { openSession } from "@/lib/db/open-session";
import { isUuid } from "@/lib/db/uploads";
import { getLocale } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

import { InterviewRoom } from "./interview-room";

const COPY = {
  id: { title: "Ruang wawancara", blocked: "Sesi tidak bisa dibuka", newSession: "Atur sesi baru" },
  en: { title: "Interview room", blocked: "This session cannot be opened", newSession: "Set up a new session" },
};

export async function generateMetadata() {
  return { title: `${COPY[await getLocale()].title} · EchoCV` };
}

async function Unavailable({ description }: { description: string }) {
  const t = COPY[await getLocale()];
  return (
    <>
      <TopBar note={t.title} language="profile" />
      <main className="px-4 pt-8 pb-16 md:px-12 md:pt-12">
        <PlaceholderPage title={t.blocked} description={description}>
          <Link href="/practice" className={buttonVariants({ className: "w-fit" })}>
            {t.newSession}
          </Link>
        </PlaceholderPage>
      </main>
    </>
  );
}

export default async function InterviewRoomPage(props: PageProps<"/practice/room">) {
  const { session: id } = await props.searchParams;
  if (!isUuid(id)) redirect("/practice");

  const opened = await openSession(await createClient(), id, "live", await getLocale());
  if ("problem" in opened) return <Unavailable description={opened.problem!} />;
  const { questions, answers } = opened;

  const statusOf = new Map(answers.map((a) => [a.session_question_id, a.status]));
  const handled = questions.flatMap((q, i) => (statusOf.get(q.id) === "analyzed" || statusOf.get(q.id) === "skipped" ? [i] : []));
  const skipped = questions.flatMap((q, i) => (statusOf.get(q.id) === "skipped" ? [i] : []));
  const next = questions.findIndex((_, i) => !handled.includes(i));
  const startAt = next === -1 ? questions.length : next;

  return (
    <InterviewRoom
      sessionId={opened.sessionId}
      questions={questions}
      startAt={startAt}
      initialHandled={handled}
      initialSkipped={skipped}
    />
  );
}
