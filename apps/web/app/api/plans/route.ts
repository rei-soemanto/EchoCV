import { PLAN_COLUMNS } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("plans")
    .select(PLAN_COLUMNS)
    .eq("active", true)
    .order("tier", { ascending: true });
  if (error) return Response.json({ error: "Could not load the plans." }, { status: 500 });
  return Response.json({ plans: data ?? [] });
}
