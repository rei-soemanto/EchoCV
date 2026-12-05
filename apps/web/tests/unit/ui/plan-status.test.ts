import billing from "@echocv/shared/billing.json";
import { describe, expect, it } from "vitest";

import {
  computeActivePlan,
  flashLocked,
  hasSubscriptionActivated,
  paymentOutcome,
  planStatus,
  purchaseTiming,
  sessionsLeft,
  type PlanUsage,
} from "@/lib/plans";

const DAY = 86_400_000;
const now = new Date("2026-12-01T00:00:00Z").getTime();
const at = (days: number) => new Date(now + days * DAY).toISOString();
const tiers = { flash: 1, live: 2, pro: 3, pro_yearly: 4, sprint: 2, premium: 3, yearly: 4 };
const plan = (periods: { plan_id: string; starts_at: string; ends_at: string }[]) => computeActivePlan({ periods, tiers }, now);

describe("computeActivePlan", () => {
  it("is free without any period", () => {
    expect(plan([])).toEqual({ plan_id: "free", starts_at: null, ends_at: null });
  });

  it("returns the running period, its tier and the plans queued after it", () => {
    const active = plan([
      { plan_id: "live", starts_at: at(-10), ends_at: at(20) },
      { plan_id: "live", starts_at: at(20), ends_at: at(50) },
    ]);
    expect(active).toMatchObject({ plan_id: "live", tier: 2, ends_at: at(20), chain_ends_at: at(50) });
    expect(active.queued).toEqual([{ plan_id: "live", starts_at: at(20), ends_at: at(50) }]);
  });

  it("picks the upgrade when the old plan ended at the same moment", () => {
    const active = plan([
      { plan_id: "live", starts_at: at(-10), ends_at: at(0) },
      { plan_id: "pro", starts_at: at(0), ends_at: at(30) },
    ]);
    expect(active).toMatchObject({ plan_id: "pro", tier: 3 });
  });

  it("goes back to Free as soon as the last plan ends, with no grace period", () => {
    expect(plan([{ plan_id: "pro", starts_at: at(-31), ends_at: at(-1) }]).plan_id).toBe("free");
  });

  it("keeps old plans running until they end", () => {
    expect(plan([{ plan_id: "premium", starts_at: at(-3), ends_at: at(27) }])).toMatchObject({ plan_id: "premium", tier: 3 });
  });

  it("locks the Flash Pass until every Live or Pro period has ended", () => {
    const running = plan([
      { plan_id: "live", starts_at: at(-10), ends_at: at(20) },
      { plan_id: "pro", starts_at: at(20), ends_at: at(50) },
    ]);
    expect(running.flash_locked_until).toBe(at(50));
    expect(flashLocked(running, now)).toBe(true);
    expect(flashLocked(plan([{ plan_id: "flash", starts_at: at(-0.5), ends_at: at(0.5) }]), now)).toBe(false);
  });
});

describe("planStatus", () => {
  it("shows how much of the current period is used", () => {
    const status = planStatus(plan([{ plan_id: "pro", starts_at: at(-15), ends_at: at(15) }]), now);
    expect(status).toMatchObject({ phase: "active", daysLeft: 15 });
    expect(status.usedFraction).toBeCloseTo(0.5, 2);
  });

  it("counts the Flash Pass in hours", () => {
    const status = planStatus(plan([{ plan_id: "flash", starts_at: at(-0.25), ends_at: at(0.75) }]), now);
    expect(status).toMatchObject({ daysLeft: 1, hoursLeft: 18 });
  });
});

describe("sessionsLeft", () => {
  const usage: PlanUsage = {
    plan_id: "flash",
    window_start: at(0),
    window_end: at(1),
    live: { used: 2, limit: 5 },
    upload: { used: 3, limit: 1 },
  };
  it("never goes below zero and is unknown without usage", () => {
    expect(sessionsLeft(usage, "live")).toBe(3);
    expect(sessionsLeft(usage, "upload")).toBe(0);
    expect(sessionsLeft(null, "live")).toBeNull();
  });
});

describe("purchaseTiming", () => {
  const pro = { tier: 3, durationDays: 30 };
  const live = { tier: 2, durationDays: 30 };
  it("starts now without a running plan", () => {
    expect(purchaseTiming(plan([]), live, now)).toEqual({ kind: "now", startsAt: at(0), endsAt: at(30) });
  });

  it("starts a higher plan now", () => {
    expect(purchaseTiming(plan([{ plan_id: "live", starts_at: at(-10), ends_at: at(20) }]), pro, now)).toEqual({
      kind: "upgrade",
      startsAt: at(0),
      endsAt: at(30),
    });
  });

  it("queues the same or a lower plan after the whole queue", () => {
    const running = plan([
      { plan_id: "pro", starts_at: at(-10), ends_at: at(20) },
      { plan_id: "pro", starts_at: at(20), ends_at: at(50) },
    ]);
    expect(purchaseTiming(running, pro, now)).toEqual({ kind: "queued", startsAt: at(50), endsAt: at(80) });
    expect(purchaseTiming(running, live, now).kind).toBe("queued");
  });
});

describe("hasSubscriptionActivated", () => {
  it("notices a queued purchase by the later end of the whole queue", () => {
    const before = plan([{ plan_id: "live", starts_at: at(-10), ends_at: at(20) }]);
    const after = plan([
      { plan_id: "live", starts_at: at(-10), ends_at: at(20) },
      { plan_id: "live", starts_at: at(20), ends_at: at(50) },
    ]);
    expect(hasSubscriptionActivated(before, before, "live")).toBe(false);
    expect(hasSubscriptionActivated(after, before, "live")).toBe(true);
  });

  it("notices an upgrade that started now", () => {
    const before = plan([{ plan_id: "pro", starts_at: at(-29), ends_at: at(1) }]);
    const after = plan([
      { plan_id: "pro", starts_at: at(-29), ends_at: at(0) },
      { plan_id: "pro_yearly", starts_at: at(0), ends_at: at(365) },
    ]);
    expect(hasSubscriptionActivated(after, before, "pro_yearly")).toBe(true);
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
