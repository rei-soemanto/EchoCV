import { describe, expect, it } from "vitest";
import { pickQuestions, parseSessionRequest } from "@/lib/db/sessions";
import { closestRole, normalizeRole } from "@/lib/practice/role";

const base = { job_field: "IT", level: "fresh_graduate", language: "en", question_set: "role_specific", mode: "live" };

describe("normalizeRole", () => {
  it("trims and collapses spaces", () => {
    expect(normalizeRole("  Data   analyst ")).toBe("Data analyst");
  });
  it("rejects empty, too long, non-string and unsafe text", () => {
    expect(normalizeRole("")).toBeNull();
    expect(normalizeRole("a")).toBeNull();
    expect(normalizeRole("x".repeat(81))).toBeNull();
    expect(normalizeRole(42)).toBeNull();
    expect(normalizeRole("<script>alert(1)</script>")).toBeNull();
    expect(normalizeRole("role; drop table")).toBeNull();
  });
  it("accepts accents, digits and common punctuation", () => {
    expect(normalizeRole("Teknisi Jaringan (L2) / Admin C++")).toBe("Teknisi Jaringan (L2) / Admin C++");
  });
});

describe("closestRole", () => {
  it("returns the exact known role regardless of case", () => {
    expect(closestRole("backend DEVELOPER")).toBe("Backend developer");
  });
  it("maps free text to the nearest known role", () => {
    expect(closestRole("Flutter Engineer")).toBe("Mobile developer");
    expect(closestRole("Senior Data Scientist")).toBe("Data / AI engineer");
    expect(closestRole("Front-end Web Dev")).toBe("Frontend developer");
    expect(closestRole("Product Designer")).toBe("UI/UX designer");
  });
  it("does not match short aliases inside other words", () => {
    expect(closestRole("Hair stylist")).toBeNull();
    expect(closestRole("Accountant")).toBeNull();
  });
  it("returns null for empty input", () => {
    expect(closestRole(null)).toBeNull();
    expect(closestRole("")).toBeNull();
  });
});

describe("custom role sessions", () => {
  it("accepts a free-text role and keeps what the user typed", () => {
    const parsed = parseSessionRequest({ ...base, role: "  Cloud   Engineer " });
    expect(parsed.ok && parsed.value.role).toBe("Cloud Engineer");
  });
  it("rejects a role with unsafe characters", () => {
    expect(parseSessionRequest({ ...base, role: "<b>x</b>" }).ok).toBe(false);
  });
  it("picks role-specific questions from the closest known role", () => {
    const parsed = parseSessionRequest({ ...base, role: "Flutter Engineer" });
    if (!parsed.ok) throw new Error("expected ok");
    const picked = pickQuestions(parsed.value, () => 0.5);
    expect(picked.length).toBeGreaterThan(0);
  });
  it("falls back to cross-role technical questions for an unknown role", () => {
    const parsed = parseSessionRequest({ ...base, role: "Hair stylist" });
    if (!parsed.ok) throw new Error("expected ok");
    const picked = pickQuestions(parsed.value, () => 0.5);
    expect(picked.length).toBeGreaterThan(0);
  });
  it("still gives general and behavioral questions to any role", () => {
    for (const question_set of ["general", "behavioral"]) {
      const parsed = parseSessionRequest({ ...base, question_set, role: "Hair stylist" });
      if (!parsed.ok) throw new Error("expected ok");
      expect(pickQuestions(parsed.value).length).toBeGreaterThan(0);
    }
  });
});
