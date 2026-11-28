import { describe, expect, it } from "vitest";

import { inappropriateWords, normalizeWord } from "@/lib/scoring/inappropriate";

const word = (text: string, startMs: number) => ({ text, startMs, endMs: startMs + 200, language: "id" as const });

describe("inappropriateWords", () => {
  it("flags whole swear words in either language with their moment", () => {
    const flagged = inappropriateWords({ words: [word("Saya", 0), word("Goblok,", 400), word("shit!", 900)] });
    expect(flagged).toEqual([
      { text: "goblok", startMs: 400 },
      { text: "shit", startMs: 900 },
    ]);
  });

  it("never flags everyday words or words that only contain a listed word", () => {
    expect(inappropriateWords({ words: [word("anjing", 0), word("babi", 200), word("taiwan", 400), word("cocok", 600)] })).toEqual([]);
  });

  it("strips punctuation at the edges only", () => {
    expect(normalizeWord("“Bego!”")).toBe("bego");
  });
});
