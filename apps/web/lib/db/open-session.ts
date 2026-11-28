import "server-only";
import { createClient } from "@/lib/supabase/server";

export type SessionQuestion = { id: string; position: number; question_text: string };

type Supabase = Awaited<ReturnType<typeof createClient>>;

const PROBLEMS = {
  id: {
    missing: "Sesi ini tidak ditemukan.",
    notLive: "Sesi ini memakai mode Unggah, bukan Live.",
    notUpload: "Sesi ini memakai mode Live, bukan Unggah.",
    closed: "Sesi ini sudah selesai atau dibatalkan.",
    noQuestions: "Sesi ini belum punya pertanyaan.",
  },
  en: {
    missing: "This session was not found.",
    notLive: "This session uses Upload mode, not Live.",
    notUpload: "This session uses Live mode, not Upload.",
    closed: "This session has already finished or been cancelled.",
    noQuestions: "This session has no questions yet.",
  },
};

export async function openSession(supabase: Supabase, id: string, mode: "live" | "upload", locale: "id" | "en" = "id") {
  const t = PROBLEMS[locale];
  const { data: session } = await supabase
    .from("practice_sessions")
    .select("id, mode, status")
    .eq("id", id)
    .maybeSingle();
  if (!session) return { problem: t.missing };
  if (session.mode !== mode) {
    return { problem: mode === "live" ? t.notLive : t.notUpload };
  }
  if (session.status !== "in_progress") return { problem: t.closed };

  const { data: questions } = await supabase
    .from("session_questions")
    .select("id, position, question_text")
    .eq("session_id", id)
    .order("position");
  if (!questions?.length) return { problem: t.noQuestions };


  const { data: answers } = await supabase
    .from("answers")
    .select("id, session_question_id, status")
    .in(
      "session_question_id",
      questions.map((q) => q.id),
    );
  return {
    sessionId: session.id as string,
    questions: questions as SessionQuestion[],
    answers: (answers ?? []) as { id: string; session_question_id: string; status: string }[],
  };
}
