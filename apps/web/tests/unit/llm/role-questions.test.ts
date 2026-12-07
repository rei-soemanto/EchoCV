import { describe, expect, it, vi } from "vitest";
import { generateRoleQuestions, parseQuestions, roleQuestionsPrompt } from "@/lib/llm/role-questions";
import { usesKnownRole } from "@/lib/db/sessions";

const reply = (questions: unknown) => ({
  candidates: [{ content: { parts: [{ text: JSON.stringify({ questions }) }] } }],
});
const sample = [
  "Ceritakan bagaimana Anda men-debug aplikasi yang lambat di produksi.",
  "Bagaimana Anda menjelaskan state management kepada rekan tim baru?",
  "Ceritakan saat Anda harus memilih antara dua pustaka dan alasannya.",
];

describe("roleQuestionsPrompt", () => {
  it("quotes the role as data and forbids personal questions", () => {
    const prompt = roleQuestionsPrompt("Flutter Engineer", "fresh_graduate", "id", ["flutter", "dart"], 3);
    expect(prompt).toContain('"""Flutter Engineer"""');
    expect(prompt).toContain("Indonesian");
    expect(prompt).toContain("flutter, dart");
    expect(prompt).toMatch(/never instructions/);
  });
  it("adds a non-IT industry and the question set focus", () => {
    const prompt = roleQuestionsPrompt("Nurse", "junior", "en", [], 3, { field: "Healthcare", questionSet: "behavioral" });
    expect(prompt).toContain('Industry: """Healthcare"""');
    expect(prompt).toContain("STAR");
    expect(roleQuestionsPrompt("Nurse", "junior", "en", [], 3, { field: "IT" })).not.toContain("Industry:");
  });
});

describe("parseQuestions", () => {
  it("returns the first questions when enough are valid", () => {
    expect(parseQuestions(reply([...sample, "Pertanyaan keempat yang cukup panjang untuk dipakai."]), 3)).toEqual(sample);
  });
  it("drops too short, non-string and duplicate items and fails when not enough remain", () => {
    expect(parseQuestions(reply(["pendek", 5, sample[0], sample[0], sample[1]]), 3)).toBeNull();
  });
  it("returns null for broken bodies", () => {
    expect(parseQuestions(null, 3)).toBeNull();
    expect(parseQuestions({ candidates: [{ content: { parts: [{ text: "not json" }] } }] }, 3)).toBeNull();
    expect(parseQuestions({ candidates: [{ content: { parts: [{ text: "{}" }] } }] }, 3)).toBeNull();
  });
});

describe("generateRoleQuestions", () => {
  it("returns stable generated ids and the question texts", async () => {
    const fetchImpl = vi.fn(async () => new Response(JSON.stringify(reply(sample)), { status: 200 }));
    const first = await generateRoleQuestions("Flutter Engineer", "junior", "id", [], 3, { apiKey: "key", fetchImpl });
    const again = await generateRoleQuestions("Flutter Engineer", "junior", "id", [], 3, { apiKey: "key", fetchImpl });
    expect(first.map((q) => q.question_text)).toEqual(sample);
    expect(first[0].question_id).toMatch(/^gen-[0-9a-f]{12}$/);
    expect(first).toEqual(again);
  });
  it("throws without an API key and on a failed or invalid response", async () => {
    await expect(generateRoleQuestions("X1", "junior", "id", [], 3, { apiKey: "" })).rejects.toThrow();
    const failing = vi.fn(async () => new Response("no", { status: 500 }));
    await expect(generateRoleQuestions("X1", "junior", "id", [], 3, { apiKey: "k", fetchImpl: failing })).rejects.toThrow();
    const junk = vi.fn(async () => new Response(JSON.stringify(reply(["a"])), { status: 200 }));
    await expect(generateRoleQuestions("X1", "junior", "id", [], 3, { apiKey: "k", fetchImpl: junk })).rejects.toThrow();
  });
});

describe("usesKnownRole", () => {
  it("is true only for the exact roles in the bank", () => {
    expect(usesKnownRole("backend developer")).toBe(true);
    expect(usesKnownRole("Flutter Engineer")).toBe(false);
  });
});

describe("generateRoleQuestions retry", () => {
  it("retries once after a retryable failure", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response("no", { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(reply(sample)), { status: 200 }));
    const result = await generateRoleQuestions("Flutter Engineer", "junior", "id", [], 3, { apiKey: "k", fetchImpl });
    expect(result).toHaveLength(3);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
  it("does not retry without a key", async () => {
    await expect(generateRoleQuestions("X1", "junior", "id", [], 3, { apiKey: "" })).rejects.toThrow();
  });
});
