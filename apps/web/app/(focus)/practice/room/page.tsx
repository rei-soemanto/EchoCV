import Link from "next/link";
import { redirect } from "next/navigation";

import { PlaceholderPage } from "@/components/placeholder-page";
import { TopBar } from "@/components/top-bar";
import { buttonVariants } from "@/components/ui/button";
import { openSession } from "@/lib/db/open-session";
import { isUuid } from "@/lib/db/uploads";
import { createClient } from "@/lib/supabase/server";

import { InterviewRoom } from "./interview-room";

export const metadata = { title: "Ruang wawancara · EchoCV" };

function Unavailable({ description }: { description: string }) {
  return (
    <>
      <TopBar note="Ruang wawancara" />
      <main className="px-4 pt-8 pb-16 md:px-12 md:pt-12">
        <PlaceholderPage title="Sesi tidak bisa dibuka" description={description}>
          <Link href="/practice" className={buttonVariants({ className: "w-fit" })}>
            Atur sesi baru
          </Link>
        </PlaceholderPage>
      </main>
    </>
  );
}

export default async function InterviewRoomPage(props: PageProps<"/practice/room">) {
  const { session: id } = await props.searchParams;
  if (!isUuid(id)) redirect("/practice");

  const opened = await openSession(await createClient(), id, "live");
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
