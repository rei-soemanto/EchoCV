import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { amountMatches, newOrderId, parseNotification, paymentOutcome, type MidtransNotification } from "@/lib/db/payments";

const ALICE = "11111111-1111-4111-8111-111111111111";
const SERVER_KEY = "SB-Mid-server-test";
const SIGNATURE_KEY = "Mid-signature-test";

type Row = Record<string, unknown>;
let db: Record<string, Row[]>;
let user: { id: string; email: string } | null;
let adminConfigured: boolean;
let rpcCalls: { name: string; args: Row }[];
let snapCalls: { url: string; init: RequestInit }[];
let snapReply: () => Promise<Response>;
let usageRow: Row | null;

function table(name: string) {
  const filters: ((row: Row) => boolean)[] = [];
  let op: "select" | "update" | "insert" = "select";
  let payload: Row = {};
  let sortBy: string | null = null;
  const run = () => {
    if (op === "insert") {
      db[name].push({ status: "pending", ...payload });
      return [payload];
    }
    const matched = (db[name] ?? []).filter((row) => filters.every((f) => f(row)));
    if (op === "update") matched.forEach((row) => Object.assign(row, payload));
    if (sortBy) matched.sort((a, b) => String(a[sortBy as string]).localeCompare(String(b[sortBy as string])));
    return matched.map((row) => ({ ...row }));
  };
  const query = {
    select: () => query,
    insert: (value: Row) => ((op = "insert"), (payload = value), query),
    update: (value: Row) => ((op = "update"), (payload = value), query),
    eq: (c: string, v: unknown) => (filters.push((r) => r[c] === v), query),
    gt: (c: string, v: string) => (filters.push((r) => typeof r[c] === "string" && (r[c] as string) > v), query),
    not: (c: string) => (filters.push((r) => r[c] !== null && r[c] !== undefined), query),
    order: (c: string) => ((sortBy = c), query),
    limit: () => query,
    maybeSingle: async () => ({ data: run()[0] ?? null, error: null }),
    then: (resolve: (value: unknown) => unknown) => resolve({ data: run(), error: null }),
  };
  return query;
}

vi.mock("server-only", () => ({}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user } }) },
    from: table,
    rpc: async () => ({ data: usageRow ? [usageRow] : [], error: null }),
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => {
    if (!adminConfigured) throw new Error("Missing environment variable SUPABASE_SECRET_KEY");
    return {
      from: table,
      rpc: async (name: string, args: Row) => {
        rpcCalls.push({ name, args });
        const order = db.payment_orders.find((row) => row.id === args.p_order_id);
        if (order?.status !== "pending") return { data: false, error: null };
        order.status = "paid";
        return { data: true, error: null };
      },
    };
  },
}));

const { POST: checkout } = await import("@/app/api/checkout/route");
const { POST: notify } = await import("@/app/api/payments/midtrans/route");
const { GET: currentPlan } = await import("@/app/api/plan/route");
const { GET: listPlans } = await import("@/app/api/plans/route");

const sign = (orderId: string, statusCode: string, gross: string, key = SERVER_KEY) =>
  createHash("sha512").update(orderId + statusCode + gross + key).digest("hex");

const notification = (overrides: Partial<MidtransNotification> = {}): MidtransNotification => {
  const base = { order_id: "o1", status_code: "200", gross_amount: "9900.00", transaction_status: "settlement", transaction_id: "t1" };
  const merged = { ...base, ...overrides };
  return { signature_key: sign(merged.order_id, merged.status_code, merged.gross_amount), ...merged };
};

const post = (body: unknown) =>
  notify(new Request("http://app.test/api/payments/midtrans", { method: "POST", body: JSON.stringify(body) }));

beforeEach(() => {
  user = { id: ALICE, email: "alice@example.test" };
  adminConfigured = true;
  rpcCalls = [];
  usageRow = null;
  snapCalls = [];
  snapReply = async () => Response.json({ token: "snap-token", redirect_url: "https://app.sandbox.midtrans.com/snap/v4/redirection/x" }, { status: 201 });
  vi.stubEnv("MIDTRANS_SERVER_KEY", SERVER_KEY);
  vi.stubEnv("MIDTRANS_SIGNATURE_KEY", "");
  vi.stubEnv("MIDTRANS_IS_PRODUCTION", "");
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    snapCalls.push({ url, init });
    return snapReply();
  });
  db = {
    plans: [
      { id: "free", name: "Gratis", price_idr: 0, duration_days: 30, active: true, tier: 0, live_sessions: 3, upload_sessions: 0 },
      { id: "flash", name: "Flash Pass", price_idr: 9900, duration_days: 1, active: true, tier: 1, live_sessions: 5, upload_sessions: 1 },
      { id: "live", name: "Live Bulanan", price_idr: 19900, duration_days: 30, active: true, tier: 2, live_sessions: 15, upload_sessions: 0 },
      { id: "pro", name: "Pro Bulanan", price_idr: 39900, duration_days: 30, active: true, tier: 3, live_sessions: 20, upload_sessions: 5 },
      { id: "premium", name: "Premium", price_idr: 29000, duration_days: 30, active: false, tier: 3, live_sessions: 20, upload_sessions: 5 },
    ],
    payment_orders: [{ id: "o1", user_id: ALICE, plan_id: "flash", amount_idr: 9900, status: "pending" }],
    subscriptions: [],
    subscription_periods: [],
  };
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("payment rules", () => {
  it("counts settlement and accepted captures as paid", () => {
    expect(paymentOutcome(notification())).toBe("paid");
    expect(paymentOutcome(notification({ transaction_status: "capture", fraud_status: "accept" }))).toBe("paid");
    expect(paymentOutcome(notification({ transaction_status: "capture", fraud_status: "challenge" }))).toBe("pending");
    expect(paymentOutcome(notification({ transaction_status: "expire" }))).toBe("expired");
    expect(paymentOutcome(notification({ transaction_status: "deny" }))).toBe("failed");
    expect(paymentOutcome(notification({ transaction_status: "pending" }))).toBe("pending");
  });

  it("compares Midtrans' decimal amount with the stored whole rupiah", () => {
    expect(amountMatches("9900.00", 9900)).toBe(true);
    expect(amountMatches("1500.00", 15000)).toBe(false);
    expect(amountMatches("abc", 15000)).toBe(false);
  });

  it("keeps generated order IDs within Midtrans' 50-character limit", () => {
    for (const planId of ["flash", "live", "pro", "pro_yearly"]) {
      const id = newOrderId(planId);
      expect(id.startsWith(`echocv-${planId}-`)).toBe(true);
      expect(id.length).toBeLessThanOrEqual(50);
    }
  });

  it.each([null, [], {}, { order_id: "o1" }, { ...notification(), transaction_id: 5 }])("rejects the notification %j", (body) => {
    expect(parseNotification(body)).toBeNull();
  });
});

describe("POST /api/checkout", () => {
  const buy = (body: unknown) =>
    checkout(new Request("http://app.test/api/checkout", { method: "POST", body: JSON.stringify(body) }));

  it("creates a pending order at the stored price and returns the Snap token", async () => {
    const response = await buy({ plan_id: "pro" });
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.token).toBe("snap-token");
    expect(body.order_id).toMatch(/^echocv-pro-/);
    expect(db.payment_orders.at(-1)).toMatchObject({ id: body.order_id, user_id: ALICE, amount_idr: 39900, status: "pending" });
    expect(snapCalls[0].url).toBe("https://app.sandbox.midtrans.com/snap/v1/transactions");
    const sent = JSON.parse(String(snapCalls[0].init.body));
    expect(sent.transaction_details).toEqual({ order_id: body.order_id, gross_amount: 39900 });
    expect(sent.enabled_payments).toBeUndefined();
    expect(new Headers(snapCalls[0].init.headers).get("authorization")).toBe(`Basic ${Buffer.from(`${SERVER_KEY}:`).toString("base64")}`);
  });

  it("stores the Snap token so the same order can be reopened", async () => {
    const body = await (await buy({ plan_id: "flash" })).json();
    expect(db.payment_orders.at(-1)).toMatchObject({ id: body.order_id, snap_token: "snap-token" });
  });

  it("hides virtual account payments for the Flash Pass", async () => {
    await buy({ plan_id: "flash" });
    const sent = JSON.parse(String(snapCalls[0].init.body));
    expect(sent.enabled_payments).toContain("other_qris");
    expect(sent.enabled_payments.some((method: string) => method.endsWith("_va") || method === "echannel")).toBe(false);
  });

  it("hands back a still-pending order for the same plan instead of creating a second one", async () => {
    const recent = new Date(Date.now() - 3_600_000).toISOString();
    db.payment_orders.push({
      id: "open-1", user_id: ALICE, plan_id: "pro", amount_idr: 39900, status: "pending", created_at: recent,
      snap_token: "old-token", snap_redirect_url: "https://app.sandbox.midtrans.com/snap/v4/redirection/old",
    });
    const before = db.payment_orders.length;
    const body = await (await buy({ plan_id: "pro" })).json();
    expect(body).toMatchObject({ order_id: "open-1", token: "old-token", reused: true });
    expect(db.payment_orders).toHaveLength(before);
    expect(snapCalls).toHaveLength(0);
  });

  it("creates a new order when the open one is too old to reuse", async () => {
    const old = new Date(Date.now() - 30 * 3_600_000).toISOString();
    db.payment_orders.push({
      id: "open-old", user_id: ALICE, plan_id: "pro", amount_idr: 39900, status: "pending", created_at: old,
      snap_token: "old-token", snap_redirect_url: "https://app.sandbox.midtrans.com/snap/v4/redirection/old",
    });
    const body = await (await buy({ plan_id: "pro" })).json();
    expect(body.order_id).toMatch(/^echocv-pro-/);
  });

  it("refuses the Flash Pass while a Live or Pro plan is running", async () => {
    const day = 86_400_000;
    db.subscription_periods.push({
      user_id: ALICE, plan_id: "live",
      starts_at: new Date(Date.now() - 10 * day).toISOString(), ends_at: new Date(Date.now() + 20 * day).toISOString(),
    });
    const response = await buy({ plan_id: "flash" });
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: "flash_locked" });
    expect(snapCalls).toHaveLength(0);
    expect((await buy({ plan_id: "pro" })).status).toBe(201);
  });

  it("allows the Flash Pass again right after the plan ends, with no grace period", async () => {
    const day = 86_400_000;
    db.subscription_periods.push({
      user_id: ALICE, plan_id: "premium",
      starts_at: new Date(Date.now() - 31 * day).toISOString(), ends_at: new Date(Date.now() - day).toISOString(),
    });
    expect((await buy({ plan_id: "flash" })).status).toBe(201);
  });

  it("never trusts a price sent by the browser", async () => {
    await buy({ plan_id: "flash", price_idr: 1 });
    expect(JSON.parse(String(snapCalls[0].init.body)).transaction_details.gross_amount).toBe(9900);
  });

  it("does not sell retired plans", async () => {
    expect((await buy({ plan_id: "premium" })).status).toBe(404);
  });

  it("marks the order failed when Midtrans refuses it", async () => {
    snapReply = async () => Response.json({ error_messages: ["bad"] }, { status: 401 });
    expect((await buy({ plan_id: "flash" })).status).toBe(502);
    expect(db.payment_orders.at(-1)?.status).toBe("failed");
  });

  it.each([{}, { plan_id: 3 }, { plan_id: "../x" }, null])("rejects %j", async (body) => {
    expect((await buy(body)).status).toBe(400);
  });

  it("answers 404 for an unknown plan", async () => {
    expect((await buy({ plan_id: "free" })).status).toBe(404);
  });

  it("refuses when payments are not configured", async () => {
    vi.stubEnv("MIDTRANS_SERVER_KEY", "");
    expect((await buy({ plan_id: "flash" })).status).toBe(503);
    adminConfigured = false;
    vi.stubEnv("MIDTRANS_SERVER_KEY", SERVER_KEY);
    expect((await buy({ plan_id: "flash" })).status).toBe(503);
    expect(snapCalls).toEqual([]);
  });

  it("rejects a signed-out visitor", async () => {
    user = null;
    expect((await buy({ plan_id: "flash" })).status).toBe(401);
  });
});

describe("POST /api/payments/midtrans", () => {
  it("activates the plan for a correctly signed settlement", async () => {
    expect((await post(notification())).status).toBe(200);
    expect(rpcCalls).toEqual([{ name: "complete_payment", args: { p_order_id: "o1", p_transaction_id: "t1" } }]);
    expect(db.payment_orders[0].status).toBe("paid");
  });

  it("verifies with the separate signature key when the merchant has one", async () => {
    vi.stubEnv("MIDTRANS_SIGNATURE_KEY", SIGNATURE_KEY);
    expect((await post(notification())).status).toBe(401);
    const signed = { ...notification(), signature_key: sign("o1", "200", "9900.00", SIGNATURE_KEY) };
    expect((await post(signed)).status).toBe(200);
    expect(db.payment_orders[0].status).toBe("paid");
  });

  it("is safe to receive the same notification twice", async () => {
    await post(notification());
    expect((await post(notification())).status).toBe(200);
    expect(db.payment_orders[0].status).toBe("paid");
  });

  it("refuses a forged signature and changes nothing", async () => {
    const forged = { ...notification(), signature_key: sign("o1", "200", "9900.00", "wrong-key") };
    expect((await post(forged)).status).toBe(401);
    expect(rpcCalls).toEqual([]);
  });

  it("refuses a signed notification whose amount differs from the order", async () => {
    expect((await post(notification({ gross_amount: "1500.00" }))).status).toBe(400);
    expect(rpcCalls).toEqual([]);
  });

  it("closes the order when the payment expires", async () => {
    await post(notification({ transaction_status: "expire", status_code: "407" }));
    expect(db.payment_orders[0].status).toBe("expired");
    expect(rpcCalls).toEqual([]);
  });

  it("leaves a paid order paid when a late failure arrives", async () => {
    db.payment_orders[0].status = "paid";
    await post(notification({ transaction_status: "cancel" }));
    expect(db.payment_orders[0].status).toBe("paid");
  });

  it("answers 404 for an unknown order and 400 for junk", async () => {
    expect((await post(notification({ order_id: "nope" }))).status).toBe(404);
    expect((await post({ hello: "world" })).status).toBe(400);
    const junk = await notify(new Request("http://app.test/api/payments/midtrans", { method: "POST", body: "{" }));
    expect(junk.status).toBe(400);
  });

  it("refuses oversized bodies", async () => {
    const big = await notify(new Request("http://app.test/api/payments/midtrans", { method: "POST", body: "x".repeat(20_000) }));
    expect(big.status).toBe(413);
  });
});

describe("GET /api/plan", () => {
  const day = 86_400_000;
  const period = (plan: string, startDays: number, endDays: number) => ({
    user_id: ALICE,
    plan_id: plan,
    starts_at: new Date(Date.now() + startDays * day).toISOString(),
    ends_at: new Date(Date.now() + endDays * day).toISOString(),
  });

  it("is free without a subscription", async () => {
    expect(await (await currentPlan()).json()).toEqual({ plan_id: "free", starts_at: null, ends_at: null });
  });

  it("returns the current period, its tier and the plans queued after it", async () => {
    db.subscription_periods.push(period("live", -10, 20), { ...period("live", 20, 50) });
    const body = await (await currentPlan()).json();
    expect(body).toMatchObject({ plan_id: "live", tier: 2, flash_locked_until: db.subscription_periods[1].ends_at });
    expect(body.queued).toHaveLength(1);
    expect(body.chain_ends_at).toBe(db.subscription_periods[1].ends_at);
  });

  it("falls back to free the moment the last plan ends", async () => {
    db.subscription_periods.push(period("pro", -31, -1));
    expect((await (await currentPlan()).json()).plan_id).toBe("free");
  });

  it("adds the sessions used in the current window", async () => {
    usageRow = {
      current_plan: "flash", window_start: "2026-12-05T00:00:00Z", window_end: "2026-12-06T00:00:00Z",
      live_limit: 5, upload_limit: 1, live_used: 2, upload_used: 1,
    };
    db.subscription_periods.push(period("flash", 0, 1));
    expect((await (await currentPlan()).json()).usage).toEqual({
      plan_id: "flash",
      window_start: "2026-12-05T00:00:00Z",
      window_end: "2026-12-06T00:00:00Z",
      live: { used: 2, limit: 5 },
      upload: { used: 1, limit: 1 },
    });
  });

  it("rejects a signed-out visitor", async () => {
    user = null;
    expect((await currentPlan()).status).toBe(401);
  });
});

describe("GET /api/plans", () => {
  it("lists the active plans with their session limits by tier, without needing sign-in", async () => {
    user = null;
    db.plans.push({ id: "pro_yearly", name: "Pro Tahunan", price_idr: 449000, duration_days: 365, active: true, tier: 4, live_sessions: 20, upload_sessions: 5 });
    const body = await (await listPlans()).json();
    expect(body.plans.map((plan: Row) => [plan.id, plan.price_idr, plan.live_sessions, plan.upload_sessions])).toEqual([
      ["free", 0, 3, 0],
      ["flash", 9900, 5, 1],
      ["live", 19900, 15, 0],
      ["pro", 39900, 20, 5],
      ["pro_yearly", 449000, 20, 5],
    ]);
  });
});
