import billing from "@echocv/shared/billing.json";
import { describe, expect, it } from "vitest";

import { GRACE_DAYS, graceEndsAt, paymentOutcome, planStatus } from "@/lib/plans";

const DAY = 86_400_000;
const start = "2026-11-01T00:00:00Z";
const end = "2026-12-01T00:00:00Z";
const at = (iso: string) => new Date(iso).getTime();

describe("planStatus", () => {
  it("reads the grace length from shared/billing.json", () => {
    expect(GRACE_DAYS).toBe(billing.graceDays);
    expect(graceEndsAt(end)).toBe(new Date(at(end) + GRACE_DAYS * DAY).toISOString());
  });

  it("shows how much of an active plan is used and how many days are left", () => {
    const status = planStatus({ plan_id: "premium", starts_at: start, ends_at: end }, at("2026-11-16T00:00:00Z"));
    expect(status).toMatchObject({ phase: "active", planId: "premium", daysLeft: 15, graceUsedFraction: 0 });
    expect(status.usedFraction).toBeCloseTo(0.5, 2);
  });

  it("enters the grace period once the plan ends", () => {
    const status = planStatus({ plan_id: "premium", starts_at: start, ends_at: end }, at(end) + 2 * DAY);
    expect(status).toMatchObject({ phase: "grace", usedFraction: 1, daysLeft: 0, graceDaysLeft: GRACE_DAYS - 2 });
    expect(status.graceUsedFraction).toBeCloseTo(2 / GRACE_DAYS, 5);
  });

  it("is free without a paid plan", () => {
    expect(planStatus({ plan_id: "free", starts_at: null, ends_at: null }).phase).toBe("free");
  });
});

describe("paymentOutcome", () => {
  const now = at("2026-11-29T12:00:00Z");
  it("maps every order status to approved, declined or pending", () => {
    expect(paymentOutcome({ status: "paid", created_at: "2026-11-29T11:00:00Z" }, now)).toBe("approved");
    expect(paymentOutcome({ status: "failed", created_at: "2026-11-29T11:00:00Z" }, now)).toBe("declined");
    expect(paymentOutcome({ status: "expired", created_at: "2026-11-29T11:00:00Z" }, now)).toBe("declined");
    expect(paymentOutcome({ status: "pending", created_at: "2026-11-29T11:00:00Z" }, now)).toBe("pending");
  });

  it("treats a payment left pending past its expiry as declined", () => {
    const old = new Date(now - (billing.pendingPaymentExpiresHours + 1) * 3_600_000).toISOString();
    expect(paymentOutcome({ status: "pending", created_at: old }, now)).toBe("declined");
  });
});
