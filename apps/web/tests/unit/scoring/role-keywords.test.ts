import bank from "@echocv/shared/questions/bank.json";
import keywords from "@echocv/shared/questions/role-keywords.json";
import skills from "@echocv/shared/questions/role-skills.json";
import rubric from "@echocv/shared/rubric.json";
import { describe, expect, it } from "vitest";

import { keywordCheck, roleKeywords } from "@/lib/scoring/role-keywords";

const say = (sentence: string) => ({
  words: sentence.split(" ").map((text, i) => ({ text, startMs: i * 300, endMs: i * 300 + 250, language: "en" as const })),
});
const backend = { role: "Backend developer", job_field: "IT", question_set: "role_specific" };

describe("role keywords list", () => {
  it("names every scraped skill in Indonesian and English", () => {
    const scraped = new Set(Object.values(skills.roles).flatMap((role) => role.skills.map((item) => item.skill)));
    const terms = keywords.terms as Record<string, { id: string; en: string; also: string[] }>;
    expect([...scraped].filter((skill) => !terms[skill])).toEqual([]);
    for (const [skill, term] of Object.entries(terms)) {
      expect(term.id.trim(), skill).not.toBe("");
      expect(term.en.trim(), skill).not.toBe("");
    }
  });

  it("gives every role in the question bank its keywords, in the session language", () => {
    for (const role of bank.enums.roles) {
      const found = roleKeywords(role, "IT", "id");
      expect(found.length, role).toBeGreaterThan(0);
      expect(found.length, role).toBeLessThanOrEqual(rubric.roleKeywords.limit);
    }
    expect(roleKeywords("Data / AI engineer", "IT", "en").map((keyword) => keyword.label)).toContain("machine learning");
    expect(roleKeywords("UI/UX designer", "IT", "id").map((keyword) => keyword.label)).toContain("komunikasi");
    expect(roleKeywords("UI/UX designer", "IT", "en").map((keyword) => keyword.label)).toContain("communication");
  });

  it("uses the field when the role itself is unknown, and gives nothing when both are unknown", () => {
    expect(roleKeywords("Staff", "Accountant", "id").map((keyword) => keyword.label)).toContain("akuntansi");
    expect(roleKeywords("Hair stylist", "Beauty", "en")).toEqual([]);
  });
});

describe("keywordCheck", () => {
  it("passes an answer that uses a keyword in either language or a spoken form", () => {
    expect(keywordCheck(say("I tuned the slow SQL query."), backend, "en")).toMatchObject({ missed: false, used: ["SQL"] });
    expect(keywordCheck(say("Saya memakai basis data dan Docker"), backend, "id")).toMatchObject({ missed: false, used: ["SQL", "Docker"] });
    expect(keywordCheck(say("Saya sering berkomunikasi dengan tim"), backend, "id")?.used).toEqual(["komunikasi"]);
  });

  it("marks an answer that uses none of the keywords and names them", () => {
    const check = keywordCheck(say("I worked hard and finished on time"), backend, "en");
    expect(check?.missed).toBe(true);
    expect(check?.missing).toEqual(check?.keywords);
    expect(check?.missing).toContain("SQL");
  });

  it("matches whole words only", () => {
    expect(keywordCheck(say("I like javanese food and sequels"), backend, "en")?.missed).toBe(true);
  });

  it("applies only to the question sets in the rubric", () => {
    expect(rubric.roleKeywords.questionSets).toEqual(["role_specific"]);
    expect(keywordCheck(say("I worked hard"), { ...backend, question_set: "general" }, "en")).toBeNull();
    expect(keywordCheck(say("I worked hard"), { ...backend, question_set: "behavioral" }, "en")).toBeNull();
  });

  it("skips roles without keywords and sessions without a role", () => {
    expect(keywordCheck(say("I worked hard"), { role: "Hair stylist", job_field: "Beauty", question_set: "role_specific" }, "en")).toBeNull();
    expect(keywordCheck(say("I worked hard"), {}, "en")).toBeNull();
  });
});
