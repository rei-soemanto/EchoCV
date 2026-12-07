import { describe, expect, it } from "vitest";
import { needsWrittenQuestions, pickQuestions, parseSessionRequest } from "@/lib/db/sessions";
import { closestRole, isItField, normalizeField, normalizeRole } from "@/lib/practice/role";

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

describe("normalizeField", () => {
  it("keeps any industry text and maps IT names to IT", () => {
    expect(normalizeField("  Finance  ")).toBe("Finance");
    expect(normalizeField("Teknologi Informasi")).toBe("IT");
    expect(isItField(normalizeField("information technology") ?? "")).toBe(true);
  });
  it("rejects empty, long and unsafe text", () => {
    expect(normalizeField("")).toBeNull();
    expect(normalizeField("x".repeat(61))).toBeNull();
    expect(normalizeField("<b>")).toBeNull();
    expect(normalizeField(7)).toBeNull();
  });
});

describe("non-IT sessions", () => {
  it("accept a typed industry and skip bank role questions", () => {
    const parsed = parseSessionRequest({ ...base, job_field: "Healthcare", role: "Nurse" });
    expect(parsed).toMatchObject({ ok: true, value: { job_field: "Healthcare" } });
    expect(needsWrittenQuestions({ ...base, job_field: "Healthcare", role: "Nurse", quick_start: false })).toBe(true);
    expect(needsWrittenQuestions({ ...base, role: "Backend developer", quick_start: false })).toBe(false);
    expect(needsWrittenQuestions({ ...base, role: "Flutter Engineer", quick_start: false })).toBe(true);
    expect(needsWrittenQuestions({ ...base, job_field: "Healthcare", role: "Nurse", quick_start: true })).toBe(false);
  });
  it("fall back to general questions without IT wording", () => {
    const picked = pickQuestions({ ...base, job_field: "Healthcare", role: "Nurse", question_set: "behavioral", level: "fresh_graduate", quick_start: false } as never, () => 0.5);
    expect(picked.length).toBeGreaterThan(0);
    expect(picked.every((question) => !/technolog|software|\bIT\b/i.test(question.question_text))).toBe(true);
    expect(pickQuestions({ ...base, job_field: "Healthcare", role: "Nurse", question_set: "role_specific", quick_start: false } as never)).toEqual([]);
  });
});
