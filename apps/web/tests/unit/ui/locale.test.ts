import { describe, expect, it } from "vitest";

import { birthDateError } from "@/lib/auth";
import { isLocale, localeFromHeader } from "@/lib/i18n/locale";
import { localizePlans, PLANS } from "@/lib/plans";
import { hintText } from "@/lib/practice/room";
import { failureReasonMessage } from "@/lib/practice/video-upload";

describe("localeFromHeader", () => {
  it("follows the browser's preferred language", () => {
    expect(localeFromHeader("en-US,en;q=0.9")).toBe("en");
    expect(localeFromHeader("id-ID,id;q=0.9,en;q=0.8")).toBe("id");
    expect(localeFromHeader("en;q=0.5,id;q=0.9")).toBe("id");
    expect(localeFromHeader("fr-FR,en;q=0.7")).toBe("en");
  });

  it("falls back to Indonesian", () => {
    expect(localeFromHeader(null)).toBe("id");
    expect(localeFromHeader("fr-FR,de;q=0.8")).toBe("id");
  });
});

describe("isLocale", () => {
  it("accepts only id and en", () => {
    expect(isLocale("id")).toBe(true);
    expect(isLocale("en")).toBe(true);
    expect(isLocale("fr")).toBe(false);
    expect(isLocale(null)).toBe(false);
  });
});

describe("English copy", () => {
  it("is used by the helpers when asked and stays Indonesian by default", () => {
    expect(birthDateError("not-a-date", new Date(), "en")).toBe("Enter a valid date of birth.");
    expect(birthDateError("not-a-date")).toBe("Isi tanggal lahir yang benar.");
    expect(hintText("look_at_camera", [], "en")[0]).toContain("camera");
    expect(failureReasonMessage("timeout", "en")).toContain("took too long");
  });

  it("translates every plan", () => {
    const english = localizePlans(PLANS, "en");
    expect(english.map((plan) => plan.name)).toEqual(["Free", "Flash Pass", "Live Monthly", "Pro Monthly", "Pro Yearly"]);
    expect(english.find((plan) => plan.id === "pro")?.period).toBe("per month");
    expect(english.find((plan) => plan.id === "flash")?.features).toEqual([
      "5 Live and 1 Upload session",
      "Lasts 24 hours from payment",
      "Never renews automatically",
    ]);
    expect(localizePlans(PLANS, "id")[0].name).toBe("Gratis");
  });
});
