import { expect, test } from "@playwright/test";

import { SIGNED_OUT_STATE } from "./auth-state";

test.describe("signed out", () => {
  test.use({ storageState: SIGNED_OUT_STATE });

  test("landing page sends a signed-out visitor to sign-in, then practice", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Jawab lebih baik");
    await page.getByRole("link", { name: "Mulai latihan gratis" }).first().click();
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fpractice$/);
    await expect(page.getByRole("heading", { name: "Masuk", exact: true })).toBeVisible();
  });

  test("sessions API refuses to create a session without sign-in", async ({ request }) => {
    const res = await request.post("/api/sessions", {
      data: {
        job_field: "IT",
        role: "Frontend developer",
        level: "fresh_graduate",
        language: "id",
        question_set: "behavioral",
        mode: "live",
      },
    });
    expect(res.status()).toBe(401);
  });
});

test("sidebar reaches every app page and marks the current one", async ({ page }) => {
  await page.goto("/dashboard");
  const nav = page.getByRole("navigation", { name: "Navigasi utama" });
  for (const [label, path] of [
    ["Latihan baru", "/practice"],
    ["Riwayat sesi", "/history"],
    ["Kemajuan", "/progress"],
    ["Paket", "/plans"],
    ["Pengaturan dan privasi", "/privacy"],
    ["Beranda", "/dashboard"],
  ]) {
    await nav.getByRole("link", { name: label }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(nav.getByRole("link", { name: label })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
});
