import { createClient } from "@/lib/supabase/server";

export async function POST() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return Response.json({ error: "Sign in first." }, { status: 401 });

  const { data: endsAt, error } = await supabase.rpc("cancel_subscription");
  if (error) return Response.json({ error: "Could not cancel the subscription." }, { status: 500 });
  if (!endsAt) {
    return Response.json({ error: "There is no running Premium or Yearly subscription to cancel." }, { status: 409 });
  }
  return Response.json({ ends_at: endsAt });
}
