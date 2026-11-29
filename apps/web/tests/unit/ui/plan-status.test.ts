import billing from "@echocv/shared/billing.json";
import { describe, expect, it } from "vitest";

import { computeActivePlan, hasSubscriptionActivated, paymentOutcome, planStatus, sprintLocked } from "@/lib/plans";

const DAY = 86_400_000;
const now = new Date("2026-12-01T00:00:00Z").getTime();
const at = (days: number) => new Date(now + days * DAY).toISOString();
const graceDays = { sprint: 0, premium: 7, yearly: 7 };
const plan = (periods: { plan_id: string; starts_at: string; ends_at: string }[], cancelledAt: string | null = null) =>
  computeActivePlan({ periods, cancelledAt, graceDays }, now);

describe("computeActivePlan", () => {
  it("is free without any period", () => {
    expect(plan([])).toEqual({ plan_id: "free", starts_at: null, ends_at: null });
  });

  it("returns the running period and the plans queued after it", () => {
    const active = plan([
      { plan_id: "premium", starts_at: at(-10), ends_at: at(20) },
      { plan_id: "yearly", starts_at: at(20), ends_at: at(385) },
    ]);
    expect(active).toMatchObject({ plan_id: "premium", phase: "active", ends_at: at(20), chain_ends_at: at(385), grace_ends_at: at(392) });
    expect(active.queued).toEqual([{ plan_id: "yearly", starts_at: at(20), ends_at: at(385) }]);
  });

  it("keeps Premium or Yearly for 7 days after the last due date", () => {
    expect(plan([{ plan_id: "premium", starts_at: at(-33), ends_at: at(-3) }])).toMatchObject({ plan_id: "premium", phase: "grace" });
    expect(plan([{ plan_id: "premium", starts_at: at(-40), ends_at: at(-8) }]).plan_id).toBe("free");
  });

  it("gives Sprint Pass and cancelled subscriptions no grace period", () => {
    expect(plan([{ plan_id: "sprint", starts_at: at(-8), ends_at: at(-1) }]).plan_id).toBe("free");
    expect(plan([{ plan_id: "premium", starts_at: at(-33), ends_at: at(-3) }], at(-10)).plan_id).toBe("free");
    expect(plan([{ plan_id: "premium", starts_at: at(-10), ends_at: at(20) }], at(-1))).toMatchObject({ cancelled: true, grace_ends_at: null });
  });

  it("locks Sprint Pass until every Premium or Yearly period reaches its due date", () => {
    const running = plan([
      { plan_id: "premium", starts_at: at(-10), ends_at: at(20) },
      { plan_id: "yearly", starts_at: at(20), ends_at: at(385) },
    ]);
    expect(running.sprint_locked_until).toBe(at(385));
    expect(sprintLocked(running, now)).toBe(true);
    expect(sprintLocked(plan([{ plan_id: "premium", starts_at: at(-33), ends_at: at(-3) }]), now)).toBe(false);
  });
});

describe("planStatus", () => {
  it("shows how much of the current period is used", () => {
    const status = planStatus(plan([{ plan_id: "premium", starts_at: at(-15), ends_at: at(15) }]), now);
    expect(status).toMatchObject({ phase: "active", daysLeft: 15, graceDays: 7 });
    expect(status.usedFraction).toBeCloseTo(0.5, 2);
  });

  it("shows the grace period only after the due date", () => {
    const status = planStatus(plan([{ plan_id: "premium", starts_at: at(-32), ends_at: at(-2) }]), now);
    expect(status).toMatchObject({ phase: "grace", graceDaysLeft: 5 });
    expect(status.graceUsedFraction).toBeCloseTo(2 / 7, 5);
    expect(planStatus(plan([{ plan_id: "premium", starts_at: at(-2), ends_at: at(28) }]), now).graceUsedFraction).toBe(0);
  });
});

describe("hasSubscriptionActivated", () => {
  it("notices a queued purchase by the later end of the whole queue", () => {
    const before = plan([{ plan_id: "premium", starts_at: at(-10), ends_at: at(20) }]);
    const after = plan([
      { plan_id: "premium", starts_at: at(-10), ends_at: at(20) },
      { plan_id: "yearly", starts_at: at(20), ends_at: at(385) },
    ]);
    expect(hasSubscriptionActivated(before, before, "yearly")).toBe(false);
    expect(hasSubscriptionActivated(after, before, "yearly")).toBe(true);
  });
});

describe("paymentOutcome", () => {
  const time = new Date("2026-11-29T12:00:00Z").getTime();
  it("maps every order status to approved, declined or pending", () => {
    expect(paymentOutcome({ status: "paid", created_at: "2026-11-29T11:00:00Z" }, time)).toBe("approved");
    expect(paymentOutcome({ status: "failed", created_at: "2026-11-29T11:00:00Z" }, time)).toBe("declined");
    expect(paymentOutcome({ status: "expired", created_at: "2026-11-29T11:00:00Z" }, time)).toBe("declined");
    expect(paymentOutcome({ status: "pending", created_at: "2026-11-29T11:00:00Z" }, time)).toBe("pending");
  });

  it("treats a payment left pending past its expiry as declined", () => {
    const old = new Date(time - (billing.pendingPaymentExpiresHours + 1) * 3_600_000).toISOString();
    expect(paymentOutcome({ status: "pending", created_at: old }, time)).toBe("declined");
  });
});
