import "server-only";

import { computeActivePlan, type ActivePlan } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export async function loadActivePlan(supabase: Supabase, userId: string): Promise<ActivePlan> {
  const [{ data: subscription }, { data: periods }, { data: plans }] = await Promise.all([
    supabase.from("subscriptions").select("cancelled_at").eq("user_id", userId).maybeSingle(),
    supabase
      .from("subscription_periods")
      .select("plan_id, starts_at, ends_at")
      .eq("user_id", userId)
      .order("starts_at", { ascending: true }),
    supabase.from("plans").select("id, grace_days"),
  ]);
  return computeActivePlan({
    periods: periods ?? [],
    cancelledAt: (subscription?.cancelled_at as string | null | undefined) ?? null,
    graceDays: Object.fromEntries((plans ?? []).map((plan) => [plan.id as string, Number(plan.grace_days) || 0])),
  });
}
