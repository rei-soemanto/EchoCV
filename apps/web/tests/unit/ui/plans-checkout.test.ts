import { describe, expect, it, vi } from "vitest";

import {
  createCheckout,
  fetchCurrentPlan,
  fetchPlans,
  findPlan,
  formatDurationLength,
  formatDurationPeriod,
  formatPlanDate,
  formatRupiah,
  hasSubscriptionActivated,
  initialCheckoutStage,
  isMidtransUrl,
  isPaidPlanId,
  mergeServerPlans,
  normalizeActivePlan,
  planName,
  PLANS,
  snapScriptUrl,
  type ActivePlan,
} from "@/lib/plans";

function reply(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

function fakeFetch(responseOrError: Response | Error) {
  const fn = vi.fn(async () => {
    if (responseOrError instanceof Error) throw responseOrError;
    return responseOrError;
  });
  return fn as unknown as typeof fetch & { mock: { calls: unknown[][] } };
}

describe("formatting and plan lookup helpers", () => {
  it("formats rupiah amounts in Indonesian locale", () => {
    expect(formatRupiah(0)).toBe("Rp 0");
    expect(formatRupiah(15000)).toBe("Rp 15.000");
    expect(formatRupiah(29000)).toBe("Rp 29.000");
    expect(formatRupiah(299000)).toBe("Rp 299.000");
  });

  it("formats duration period and length", () => {
    expect(formatDurationPeriod(1)).toBe("untuk 24 jam");
    expect(formatDurationPeriod(1, "en")).toBe("for 24 hours");
    expect(formatDurationPeriod(30)).toBe("per bulan");
    expect(formatDurationPeriod(365)).toBe("per tahun");
    expect(formatDurationPeriod(14)).toBe("untuk 14 hari");

    expect(formatDurationLength(1)).toBe("24 jam");
    expect(formatDurationLength(30)).toBe("30 hari");
    expect(formatDurationLength(365, "en")).toBe("365 days");
  });

  it("identifies paid plan ids and finds plans", () => {
    for (const id of ["flash", "live", "pro", "pro_yearly"]) expect(isPaidPlanId(id)).toBe(true);
    for (const id of ["sprint", "premium", "yearly", "free", "enterprise", null, undefined]) expect(isPaidPlanId(id)).toBe(false);

    expect(findPlan(PLANS, "pro")?.name).toBe("Pro Bulanan");
    expect(findPlan(PLANS, "free")?.name).toBe("Gratis");
    expect(findPlan(PLANS, "unknown")).toBeNull();
    expect(findPlan(PLANS, null)).toBeNull();
    expect(planName(PLANS, "premium")).toBe("Premium");
    expect(planName(PLANS, "yearly", "en")).toBe("Yearly");
  });

  it("lists the five plans with their session limits, cheapest tier first", () => {
    expect(PLANS.map((plan) => [plan.id, plan.price, plan.liveSessions, plan.uploadSessions])).toEqual([
      ["free", "Rp 0", 3, 0],
      ["flash", "Rp 9.900", 5, 1],
      ["live", "Rp 19.900", 15, 0],
      ["pro", "Rp 39.900", 20, 5],
      ["pro_yearly", "Rp 449.000", 20, 5],
    ]);
    expect(findPlan(PLANS, "free")?.features).toEqual(["3 sesi Live per bulan", "Mode Unggah tidak termasuk", "Kuota kembali setiap tanggal 1"]);
    expect(findPlan(PLANS, "flash")?.features[0]).toBe("5 sesi Live dan 1 sesi Unggah");
    expect(findPlan(PLANS, "pro_yearly")?.features).toContain("Hemat Rp 29.800 dibanding 12 bulan Pro Bulanan");
    expect(PLANS.filter((plan) => plan.featured).map((plan) => plan.id)).toEqual(["pro"]);
  });

  it("merges server plans with their limits, sorted by tier", () => {
    const merged = mergeServerPlans([
      { id: "pro_yearly", name: "Pro Tahunan Promo", price_idr: 399000, duration_days: 365, tier: 4, live_sessions: 25, upload_sessions: 6 },
      { id: "unknown", name: "Unknown", price_idr: 999999, duration_days: 10 },
      { id: "flash", name: "Flash Baru", price_idr: 9500, duration_days: 1, tier: 1, live_sessions: 5, upload_sessions: 1 },
    ]);

    expect(merged.map((plan) => plan.id)).toEqual(["free", "flash", "pro_yearly"]);
    expect(merged[0]).toEqual(PLANS[0]);
    expect(merged[2]).toMatchObject({
      name: "Pro Tahunan Promo",
      price: "Rp 399.000",
      period: "per tahun",
      durationDays: 365,
      liveSessions: 25,
      cta: "Pilih Pro Tahunan",
      features: ["25 sesi Live dan 6 sesi Unggah setiap 30 hari", "Berlaku 365 hari", "Tidak diperpanjang otomatis"],
    });
    expect(merged[1]).toMatchObject({ name: "Flash Baru", price: "Rp 9.500", period: "untuk 24 jam" });
  });

  it("falls back to PLANS when no valid paid server plans match", () => {
    expect(mergeServerPlans([])).toBe(PLANS);
    expect(mergeServerPlans([{ id: "free", name: "Free", price_idr: 0, duration_days: 30 }])).toBe(PLANS);
  });

  it("formats Indonesian long dates and rejects invalid dates", () => {
    const iso = "2026-12-05T10:00:00Z";
    const expected = new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    }).format(new Date(iso));

    expect(formatPlanDate(iso)).toBe(expected);
    expect(formatPlanDate(null)).toBeNull();
    expect(formatPlanDate("")).toBeNull();
    expect(formatPlanDate("not-a-date")).toBeNull();
  });

  it("reads the plan from the API safely", () => {
    expect(normalizeActivePlan(null)).toEqual({ plan_id: "free", starts_at: null, ends_at: null });
    expect(normalizeActivePlan({ plan_id: "unknown", ends_at: "2026-12-01T00:00:00Z" })).toEqual({
      plan_id: "free",
      starts_at: null,
      ends_at: null,
    });
    expect(
      normalizeActivePlan({
        plan_id: "pro",
        starts_at: "2026-11-20T00:00:00Z",
        ends_at: "2026-12-20T00:00:00Z",
        tier: 3,
        queued: [{ plan_id: "pro_yearly", starts_at: "2026-12-20T00:00:00Z", ends_at: "2027-12-20T00:00:00Z" }, { plan_id: "x" }],
        usage: { plan_id: "pro", window_start: "a", window_end: "b", live: { used: 2, limit: 20 }, upload: { used: 1, limit: 5 } },
      }),
    ).toMatchObject({ plan_id: "pro", tier: 3, queued: [{ plan_id: "pro_yearly" }], usage: { live: { used: 2, limit: 20 } } });
    expect(normalizeActivePlan({ plan_id: "pro", usage: { live: { used: -1, limit: 3 } } }).usage).toBeUndefined();
  });
});

describe("Midtrans and checkout helpers", () => {
  it("validates Midtrans URLs strictly", () => {
    expect(isMidtransUrl("https://app.sandbox.midtrans.com/snap/v4/redirection/abc")).toBe(true);
    expect(isMidtransUrl("https://app.midtrans.com/snap/v4/redirection/abc")).toBe(true);
    expect(isMidtransUrl("http://app.sandbox.midtrans.com/snap/v4/redirection/abc")).toBe(false);
    expect(isMidtransUrl("https://app.sandbox.midtrans.com.evil.example/x")).toBe(false);
    expect(isMidtransUrl("https://example.com/pay")).toBe(false);
    expect(isMidtransUrl("javascript:alert(1)")).toBe(false);
    expect(isMidtransUrl("not-a-url")).toBe(false);
  });

  it("picks sandbox or production Snap script URL", () => {
    expect(snapScriptUrl(false)).toBe("https://app.sandbox.midtrans.com/snap/snap.js");
    expect(snapScriptUrl(true)).toBe("https://app.midtrans.com/snap/snap.js");
  });

  it("detects subscription activation across free and renewal baselines", () => {
    const freeBaseline: ActivePlan = { plan_id: "free", starts_at: null, ends_at: null };
    const flashActive: ActivePlan = {
      plan_id: "flash",
      starts_at: "2026-11-28T00:00:00Z",
      ends_at: "2026-12-05T00:00:00Z",
    };

    expect(hasSubscriptionActivated(freeBaseline, freeBaseline, "flash")).toBe(false);
    expect(
      hasSubscriptionActivated({ plan_id: "flash", starts_at: null, ends_at: null }, freeBaseline, "flash"),
    ).toBe(false);
    expect(hasSubscriptionActivated(flashActive, freeBaseline, "flash")).toBe(true);
    expect(hasSubscriptionActivated(flashActive, freeBaseline, "pro")).toBe(false);

    expect(hasSubscriptionActivated(flashActive, flashActive, "flash")).toBe(false);
    expect(
      hasSubscriptionActivated(
        { ...flashActive, ends_at: "2026-12-12T00:00:00Z" },
        flashActive,
        "flash",
      ),
    ).toBe(true);

    expect(
      hasSubscriptionActivated(
        { plan_id: "pro", starts_at: null, ends_at: "2026-12-28T00:00:00Z" },
        { plan_id: "flash", starts_at: null, ends_at: null },
        "pro",
      ),
    ).toBe(true);
  });

  it("maps initial checkout stage from status and transaction_status", () => {
    expect(initialCheckoutStage({ status: "success" })).toBe("success");
    expect(initialCheckoutStage({ status: "pending" })).toBe("pending");
    expect(initialCheckoutStage({ status: "failed" })).toBe("failed");

    expect(initialCheckoutStage({ transaction_status: "settlement" })).toBe("success");
    expect(initialCheckoutStage({ transaction_status: "capture" })).toBe("success");
    expect(initialCheckoutStage({ transaction_status: "pending" })).toBe("pending");
    expect(initialCheckoutStage({ transaction_status: "deny" })).toBe("failed");
    expect(initialCheckoutStage({ transaction_status: "cancel" })).toBe("failed");
    expect(initialCheckoutStage({ transaction_status: "expire" })).toBe("failed");
    expect(initialCheckoutStage({ transaction_status: "failure" })).toBe("failed");

    expect(initialCheckoutStage({})).toBe("review");
    expect(initialCheckoutStage({ status: "other", transaction_status: "unknown" })).toBe("review");
  });
});

describe("plans and checkout fetch clients", () => {
  it("fetches server plans and falls back on errors", async () => {
    const okFetch = fakeFetch(
      reply(200, {
        plans: [{ id: "pro", name: "Premium Live", price_idr: 35000, duration_days: 30 }],
      }),
    );
    const loaded = await fetchPlans(okFetch);
    expect(okFetch).toHaveBeenCalledWith("/api/plans");
    expect(loaded.map((plan) => plan.id)).toEqual(["free", "pro"]);
    expect(loaded[1]).toMatchObject({ name: "Premium Live", price: "Rp 35.000" });

    expect(await fetchPlans(fakeFetch(reply(500, { error: "fail" })))).toBe(PLANS);
    expect(await fetchPlans(fakeFetch(reply(200, { plans: "invalid" })))).toBe(PLANS);
    expect(await fetchPlans(fakeFetch(new Response("{bad", { status: 200 })))).toBe(PLANS);
    expect(await fetchPlans(fakeFetch(new TypeError("offline")))).toBe(PLANS);
  });

  it("fetches current plan with no-store and normalizes responses", async () => {
    const okFetch = fakeFetch(
      reply(200, {
        plan_id: "flash",
        starts_at: "2026-11-28T00:00:00Z",
        ends_at: "2026-12-05T00:00:00Z",
      }),
    );
    expect(await fetchCurrentPlan(okFetch)).toMatchObject({
      ok: true,
      plan: {
        plan_id: "flash",
        starts_at: "2026-11-28T00:00:00Z",
        ends_at: "2026-12-05T00:00:00Z",
      },
    });
    expect(okFetch).toHaveBeenCalledWith("/api/plan", { cache: "no-store" });

    expect(await fetchCurrentPlan(fakeFetch(reply(200, { plan_id: "unknown" })))).toEqual({
      ok: true,
      plan: { plan_id: "free", starts_at: null, ends_at: null },
    });

    expect(await fetchCurrentPlan(fakeFetch(reply(401, { error: "Sign in first." })))).toEqual({
      ok: false,
      message: "Sesi masuk Anda berakhir. Masuk lagi untuk melihat paket Anda.",
    });
    expect(await fetchCurrentPlan(fakeFetch(reply(500, { error: "DB error" })))).toEqual({
      ok: false,
      message: "Status paket belum bisa dimuat. Coba lagi sebentar lagi.",
    });
    expect(await fetchCurrentPlan(fakeFetch(new Response("not json", { status: 200 })))).toEqual({
      ok: false,
      message: "Data paket dari server tidak terbaca. Coba lagi sebentar lagi.",
    });
    expect(await fetchCurrentPlan(fakeFetch(new TypeError("offline")))).toEqual({
      ok: false,
      message: "Koneksi terputus. Periksa internet Anda, lalu coba lagi.",
    });
  });

  it("creates checkout with plan_id only and handles all error statuses", async () => {
    const okFetch = fakeFetch(
      reply(201, {
        order_id: "echocv-pro-123",
        token: "snap-token-123",
        redirect_url: "https://app.sandbox.midtrans.com/snap/v4/redirection/abc",
      }),
    );
    const result = await createCheckout("pro", okFetch);
    expect(result).toEqual({
      ok: true,
      order: {
        order_id: "echocv-pro-123",
        token: "snap-token-123",
        redirect_url: "https://app.sandbox.midtrans.com/snap/v4/redirection/abc",
      },
    });
    expect(okFetch.mock.calls[0][0]).toBe("/api/checkout");
    const init = okFetch.mock.calls[0][1] as RequestInit;
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({ plan_id: "pro" });

    expect(
      await createCheckout("flash", fakeFetch(reply(201, { order_id: "o1" }))),
    ).toEqual({
      ok: false,
      status: 201,
      message: "Pembayaran belum bisa dimulai. Coba lagi sebentar lagi.",
    });

    const errorCases: [number, string][] = [
      [401, "Sesi masuk Anda berakhir. Masuk lagi untuk melanjutkan pembayaran."],
      [400, "Paket yang dipilih tidak tersedia. Pilih paket lain."],
      [404, "Paket yang dipilih tidak tersedia. Pilih paket lain."],
      [503, "Pembayaran sandbox Midtrans belum diaktifkan di server ini."],
      [502, "Layanan pembayaran Midtrans belum merespons. Coba lagi sebentar lagi."],
      [500, "Pembayaran belum bisa dimulai. Coba lagi sebentar lagi."],
    ];
    for (const [status, message] of errorCases) {
      expect(await createCheckout("flash", fakeFetch(reply(status, { error: "err" })))).toEqual({
        ok: false,
        status,
        message,
      });
    }

    expect(
      await createCheckout("flash", fakeFetch(reply(409, { code: "flash_locked", until: "2026-12-31T00:00:00Z" }))),
    ).toMatchObject({ ok: false, status: 409, message: expect.stringContaining("Flash Pass bisa dibeli setelah") });

    expect(await createCheckout("pro_yearly", fakeFetch(new TypeError("offline")))).toEqual({
      ok: false,
      message: "Koneksi terputus. Periksa internet Anda, lalu coba lagi.",
    });
  });
});
