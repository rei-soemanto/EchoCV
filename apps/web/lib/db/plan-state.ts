import "server-only";

import { computeActivePlan, usageFromRow, type ActivePlan, type PlanUsage } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export async function loadPlanUsage(supabase: Supabase): Promise<PlanUsage | null> {
  const { data, error } = await supabase.rpc("my_plan_usage");
  if (error) return null;
  return usageFromRow(Array.isArray(data) ? data[0] : data);
}

export async function loadActivePlan(supabase: Supabase, userId: string): Promise<ActivePlan> {
  const [{ data: periods }, { data: plans }, usage] = await Promise.all([
    supabase
      .from("subscription_periods")
      .select("plan_id, starts_at, ends_at")
      .eq("user_id", userId)
      .order("starts_at", { ascending: true }),
    supabase.from("plans").select("id, tier"),
    loadPlanUsage(supabase),
  ]);
  const active = computeActivePlan({
    periods: periods ?? [],
    tiers: Object.fromEntries((plans ?? []).map((plan) => [plan.id as string, Number(plan.tier) || 0])),
  });
  return usage ? { ...active, usage } : active;
}
