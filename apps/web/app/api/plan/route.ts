import { loadActivePlan } from "@/lib/db/plan-state";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return Response.json({ error: "Sign in first." }, { status: 401 });
  return Response.json(await loadActivePlan(supabase, auth.user.id));
}
