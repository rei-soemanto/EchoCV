import { isKeptAudio, mediaExpiresAt, readRetentionSetting, type StoredUpload } from "@/lib/db/retention";
import { isUuid, PLAYBACK_LINK_SECONDS } from "@/lib/db/uploads";
import { createClient } from "@/lib/supabase/server";

const GONE = "This recording is no longer available.";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const sessionId = query.get("session_id");
  const answerIndex = query.get("answer_index") ?? "";
  if (!isUuid(sessionId) || !/^\d{1,4}$/.test(answerIndex)) {
    return Response.json({ error: "Send session_id as a uuid and answer_index as a whole number." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return Response.json({ error: "Sign in first." }, { status: 401 });

  const { data: question } = await supabase
    .from("session_questions")
    .select("id")
    .eq("session_id", sessionId)
    .eq("position", Number(answerIndex))
    .maybeSingle();
  const { data: answer } = question
    ? await supabase.from("answers").select("id").eq("session_question_id", question.id).maybeSingle()
    : { data: null };
  if (!answer) return Response.json({ error: "Answer not found." }, { status: 404 });

  const { data: upload, error } = (await supabase
    .from("uploads")
    .select("user_id, kind, bucket, storage_path, status, created_at")
    .eq("answer_id", answer.id)
    .eq("status", "processed")
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle()) as { data: StoredUpload | null; error: unknown };
  if (error) return Response.json({ error: "Could not load the recording." }, { status: 500 });
  if (!upload) return Response.json({ error: GONE }, { status: 410 });

  const days = await readRetentionSetting(supabase, "answer_media_days");
  if (days === null) return Response.json({ error: "The retention setting is not set up." }, { status: 500 });
  const { data: consent } = await supabase
    .from("consents")
    .select("model_training, hr_rater_sharing")
    .eq("user_id", auth.user.id)
    .maybeSingle();

  const expiresAt = isKeptAudio(upload, consent) ? null : mediaExpiresAt(upload.created_at, days);
  const secondsLeft = expiresAt ? Math.floor((expiresAt.getTime() - Date.now()) / 1000) : PLAYBACK_LINK_SECONDS;
  if (secondsLeft <= 0) return Response.json({ error: GONE }, { status: 410 });
  const expiresIn = Math.min(PLAYBACK_LINK_SECONDS, secondsLeft);

  const { data: link } = await supabase.storage.from(upload.bucket).createSignedUrl(upload.storage_path, expiresIn);
  if (!link) return Response.json({ error: GONE }, { status: 410 });

  return Response.json(
    { kind: upload.kind, url: link.signedUrl, expires_in: expiresIn, available_until: expiresAt?.toISOString() ?? null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
