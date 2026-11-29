import {
  mergeServerPlans,
  PLANS,
  type ActivePlan,
  type ServerPlan,
} from "@/lib/plans";
import { getLocale } from "@/lib/i18n/server";
import { loadActivePlan } from "@/lib/db/plan-state";
import { createClient } from "@/lib/supabase/server";

import { PlansView } from "./plans-view";

export async function generateMetadata() {
  return { title: (await getLocale()) === "en" ? "Plans · EchoCV" : "Paket · EchoCV" };
}

export default async function PlansPage() {
  const supabase = await createClient();
  const [{ data: planRows }, { data: auth }] = await Promise.all([
    supabase
      .from("plans")
      .select("id, name, price_idr, duration_days")
      .eq("active", true)
      .order("price_idr", { ascending: true }),
    supabase.auth.getUser(),
  ]);

  const initialPlans =
    Array.isArray(planRows) && planRows.length > 0
      ? mergeServerPlans(planRows as ServerPlan[])
      : PLANS;

  let initialActive: ActivePlan = { plan_id: "free", starts_at: null, ends_at: null };
  if (auth.user) {
    initialActive = await loadActivePlan(supabase, auth.user.id);
  }

  return <PlansView initialPlans={initialPlans} initialActive={initialActive} />;
}
