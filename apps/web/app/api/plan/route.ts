import { graceEndsAt, normalizeActivePlan } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return Response.json({ error: "Sign in first." }, { status: 401 });

  const { data: subscription, error } = await supabase
    .from("subscriptions")
    .select("plan_id, starts_at, ends_at")
    .eq("user_id", auth.user.id)
    .maybeSingle();
  if (error) return Response.json({ error: "Could not load your plan." }, { status: 500 });

  const active = normalizeActivePlan(subscription);
  if (active.plan_id === "free" || !active.ends_at) {
    return Response.json({ plan_id: "free", starts_at: null, ends_at: null });
  }
  const inGrace = new Date(active.ends_at).getTime() <= Date.now();
  return Response.json({ ...active, in_grace: inGrace, grace_ends_at: graceEndsAt(active.ends_at) });
}
