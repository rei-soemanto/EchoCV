import billing from "@echocv/shared/billing.json";

import { basicAuth, midtransServerKey, newOrderId, parsePlanRequest, snapRequestBody, snapUrl, type PaidPlan } from "@/lib/db/payments";
import { loadActivePlan } from "@/lib/db/plan-state";
import { flashLocked } from "@/lib/plans";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const SNAP_TIMEOUT_MS = 15_000;

export async function POST(request: Request) {
  const planId = parsePlanRequest(await request.json().catch(() => null));
  if (!planId) return Response.json({ error: "Send { \"plan_id\": \"flash\" | \"live\" | \"pro\" | \"pro_yearly\" }." }, { status: 400 });

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return Response.json({ error: "Sign in first." }, { status: 401 });

  const serverKey = midtransServerKey();
  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    return Response.json({ error: "Payments are not set up on this server." }, { status: 503 });
  }
  if (!serverKey) return Response.json({ error: "Payments are not set up on this server." }, { status: 503 });

  const { data: plan } = await supabase
    .from("plans")
    .select("id, name, price_idr, duration_days")
    .eq("id", planId)
    .eq("active", true)
    .maybeSingle();
  if (!plan || Number(plan.price_idr) <= 0) return Response.json({ error: "That plan does not exist." }, { status: 404 });

  if (plan.id === "flash") {
    const active = await loadActivePlan(supabase, auth.user.id);
    if (flashLocked(active)) {
      return Response.json(
        { error: "Flash Pass is available once the running Live or Pro plan has ended.", code: "flash_locked", until: active.flash_locked_until },
        { status: 409 },
      );
    }
  }

  const reuseSince = new Date(Date.now() - billing.reusePendingOrderHours * 3_600_000).toISOString();
  const { data: open } = await admin
    .from("payment_orders")
    .select("id, snap_token, snap_redirect_url")
    .eq("user_id", auth.user.id)
    .eq("plan_id", plan.id)
    .eq("status", "pending")
    .gt("created_at", reuseSince)
    .not("snap_token", "is", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (open?.snap_token && open.snap_redirect_url) {
    return Response.json({ order_id: open.id, token: open.snap_token, redirect_url: open.snap_redirect_url, reused: true });
  }

  const orderId = newOrderId(plan.id);
  const { error: orderError } = await admin
    .from("payment_orders")
    .insert({ id: orderId, user_id: auth.user.id, plan_id: plan.id, amount_idr: plan.price_idr });
  if (orderError) return Response.json({ error: "Could not start the payment. Try again." }, { status: 500 });

  let snap: Response;
  try {
    snap = await fetch(snapUrl(), {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: basicAuth(serverKey) },
      body: JSON.stringify(snapRequestBody(orderId, plan as PaidPlan, auth.user.email ?? null)),
      signal: AbortSignal.timeout(SNAP_TIMEOUT_MS),
    });
  } catch {
    await admin.from("payment_orders").update({ status: "failed" }).eq("id", orderId);
    return Response.json({ error: "The payment service did not answer. Try again." }, { status: 502 });
  }
  const body = (await snap.json().catch(() => null)) as { token?: unknown; redirect_url?: unknown } | null;
  if (!snap.ok || typeof body?.token !== "string" || typeof body.redirect_url !== "string") {
    await admin.from("payment_orders").update({ status: "failed" }).eq("id", orderId);
    return Response.json({ error: "The payment service refused the order. Try again." }, { status: 502 });
  }

  await admin
    .from("payment_orders")
    .update({ snap_token: body.token, snap_redirect_url: body.redirect_url })
    .eq("id", orderId);

  return Response.json({ order_id: orderId, token: body.token, redirect_url: body.redirect_url }, { status: 201 });
}
