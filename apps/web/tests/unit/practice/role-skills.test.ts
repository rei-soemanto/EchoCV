import { describe, expect, it } from "vitest";
import { skillsForRole } from "@/lib/practice/role-skills";

describe("skillsForRole", () => {
  it("returns scraped skills for a role that matches a scraped query", () => {
    const skills = skillsForRole("Senior Data Analyst");
    expect(skills.length).toBeGreaterThan(0);
    expect(skills.length).toBeLessThanOrEqual(8);
  });
  it("falls back to the industry when the role has no match", () => {
    expect(skillsForRole("Hair stylist", "Data analyst").length).toBeGreaterThan(0);
    expect(skillsForRole("Hair stylist", "IT")).toEqual([]);
  });
  it("returns nothing for a role with no scraped match", () => {
    expect(skillsForRole("Hair stylist")).toEqual([]);
  });
});
