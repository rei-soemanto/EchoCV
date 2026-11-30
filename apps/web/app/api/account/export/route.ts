import { accountExportPdf } from "@/lib/account-export-pdf";
import { getLocale } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

const TABLES = ["practice_sessions", "session_questions", "answers", "uploads", "reports"] as const;

export async function GET(request: Request) {
  const format = new URL(request.url).searchParams.get("format") === "json" ? "json" : "pdf";
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return Response.json({ error: "Sign in first." }, { status: 401 });
  const userId = auth.user.id;

  const [profile, consents, ...rows] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase.from("consents").select("*").eq("user_id", userId).maybeSingle(),
    ...TABLES.map((table) => supabase.from(table).select("*").eq("user_id", userId)),
  ]);
  if (profile.error || consents.error || rows.some((result) => result.error)) {
    return Response.json({ error: "Could not collect your data. Try again in a moment." }, { status: 500 });
  }

  const exportedAt = new Date().toISOString();
  const body = {
    exported_at: exportedAt,
    account: { id: userId, email: auth.user.email ?? null, created_at: auth.user.created_at },
    profile: profile.data,
    consents: consents.data,
    ...Object.fromEntries(TABLES.map((table, index) => [table, rows[index].data ?? []])),
    note: "Answer audio and videos are files in private storage and are not included. They are deleted automatically 7 days after analysis, except audio you agreed to keep.",
  };

  if (format === "pdf") {
    const pdf = await accountExportPdf({
      exportedAt,
      account: { email: auth.user.email ?? null, createdAt: auth.user.created_at },
      profile: profile.data,
      consents: consents.data,
      sessions: rows[0].data ?? [],
      questions: rows[1].data ?? [],
      answers: rows[2].data ?? [],
      reports: rows[4].data ?? [],
    }, await getLocale());
    return new Response(pdf as BodyInit, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="echocv-data-${exportedAt.slice(0, 10)}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  }

  return new Response(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="echocv-data-${exportedAt.slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
