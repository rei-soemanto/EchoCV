import { generateRoleQuestions } from "@/lib/llm/role-questions";
import { parseSessionRequest, pickQuestions, QUESTIONS_PER_SESSION, needsWrittenQuestions } from "@/lib/db/sessions";
import { skillsForRole } from "@/lib/practice/role-skills";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = parseSessionRequest(body);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return Response.json({ error: "Sign in first." }, { status: 401 });

  const wanted = parsed.value;
  const generated =
    needsWrittenQuestions(wanted)
      ? await generateRoleQuestions(
          wanted.role,
          wanted.level,
          wanted.language,
          skillsForRole(wanted.role, wanted.job_field),
          QUESTIONS_PER_SESSION,
          { field: wanted.job_field, questionSet: wanted.question_set },
        ).catch(() => null)
      : null;
  const questions = generated ?? pickQuestions(wanted);
  if (questions.length === 0) {
    return Response.json({ error: "No questions match this role, level and question set." }, { status: 422 });
  }

  const { job_field, role, level, language, question_set, mode } = parsed.value;
  const { data: session, error: sessionError } = await supabase
    .from("practice_sessions")
    .insert({ job_field, role, level, language, question_set, mode, user_id: auth.user.id })
    .select("id, job_field, role, level, language, question_set, mode, status, created_at")
    .single();
  if (sessionError?.message === "session_limit_reached") {
    return Response.json(
      { error: "You have used every session of this mode in your plan for now.", code: "limit_reached", mode },
      { status: 403 },
    );
  }
  if (sessionError || !session) {
    return Response.json({ error: "Could not create the session." }, { status: 500 });
  }

  const { error: questionsError } = await supabase.from("session_questions").insert(
    questions.map((question, position) => ({
      ...question,
      position,
      session_id: session.id,
      user_id: auth.user.id,
    })),
  );
  if (questionsError) {
    const { data: discarded } = await supabase.rpc("discard_new_session", { p_session_id: session.id });
    if (!discarded) await supabase.from("practice_sessions").delete().eq("id", session.id);
    return Response.json({ error: "Could not create the session." }, { status: 500 });
  }

  return Response.json(
    { ...session, questions: questions.map((question, position) => ({ ...question, position })) },
    { status: 201 },
  );
}
