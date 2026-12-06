import { describe, expect, it } from "vitest";

import { evaluatePassword, formatCrackTime } from "@/lib/password-strength";

describe("evaluatePassword", () => {
  it.each(["", "password", "Password1!", "Qwerty123!", "12345678Aa!", "Aa1!Aa1!Aa1!", "aaaaaaaaaaaa", "abcdefghij1A!"])(
    "rejects the guessable password %j",
    (password) => {
      expect(evaluatePassword(password).acceptable).toBe(false);
    },
  );

  it.each(["k9#Vm2$xLq7!", "Tr4in-Bridge-Moon!9", "d8&Pz1wQ@u5N"])("accepts the hard password %j", (password) => {
    const report = evaluatePassword(password);
    expect(report.rules.every((rule) => rule.ok)).toBe(true);
    expect(["hard", "very_hard"]).toContain(report.strength);
    expect(report.acceptable).toBe(true);
  });

  it("names every missing rule", () => {
    const missing = evaluatePassword("abc").rules.filter((rule) => !rule.ok).map((rule) => rule.id);
    expect(missing).toEqual(expect.arrayContaining(["length", "upper", "number", "symbol"]));
  });

  it("refuses a password built from the email name", () => {
    expect(evaluatePassword("Budi.Santoso-2026!", "budi.santoso@example.test").acceptable).toBe(false);
  });

  it("estimates longer passwords as slower to crack", () => {
    expect(evaluatePassword("k9#Vm2$xLq7!Zr").seconds).toBeGreaterThan(evaluatePassword("k9#Vm2$xLq").seconds);
  });

  it("treats a real unicode password by characters, not bytes", () => {
    expect(evaluatePassword("Kata-Sandi-ñ9!x").rules.find((rule) => rule.id === "length")?.ok).toBe(true);
  });
});

describe("formatCrackTime", () => {
  it.each([
    [0.2, "id", "seketika"],
    [30, "en", "30 seconds"],
    [7200, "en", "2 hours"],
    [86_400 * 3, "id", "3 hari"],
    [31_536_000 * 5, "en", "5 years"],
    [31_536_000 * 400, "en", "4 centuries"],
    [31_536_000 * 5000, "id", "lebih dari 1.000 tahun"],
  ] as const)("writes %d seconds as %s in %s", (seconds, locale, expected) => {
    expect(formatCrackTime(seconds, locale)).toBe(expected);
  });
});
