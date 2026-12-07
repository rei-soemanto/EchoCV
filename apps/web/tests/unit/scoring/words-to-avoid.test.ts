import list from "@echocv/shared/questions/words-to-avoid.json";
import { describe, expect, it } from "vitest";

import { phraseTokens } from "@/lib/scoring/phrases";
import { wordsToAvoid, wordsToAvoidTips } from "@/lib/scoring/words-to-avoid";

const say = (sentence: string) => ({
  words: sentence.split(" ").map((text, i) => ({ text, startMs: i * 300, endMs: i * 300 + 250, language: "en" as const })),
});

describe("words to avoid list", () => {
  it("has phrases, a label and a tip in Indonesian and English for every entry", () => {
    expect(list.entries.length).toBeGreaterThan(5);
    for (const entry of list.entries) {
      expect(entry.phrases.id.length, entry.key).toBeGreaterThan(0);
      expect(entry.phrases.en.length, entry.key).toBeGreaterThan(0);
      for (const language of ["id", "en"] as const) {
        expect(entry.label[language].trim(), entry.key).not.toBe("");
        expect(entry.tip[language].trim(), entry.key).not.toBe("");
      }
    }
    expect(new Set(list.entries.map((entry) => entry.key)).size).toBe(list.entries.length);
  });

  it("never lists the same phrase twice", () => {
    const phrases = list.entries.flatMap((entry) => [...entry.phrases.id, ...entry.phrases.en].map((phrase) => phraseTokens(phrase).join(" ")));
    expect(phrases.filter((phrase, i) => phrases.indexOf(phrase) !== i)).toEqual([]);
  });

  it("gives the tips in the page language", () => {
    expect(wordsToAvoidTips("id")).toHaveLength(list.entries.length);
    expect(wordsToAvoidTips("en")[0].tip).toBe(list.entries[0].tip.en);
    expect(wordsToAvoidTips("id")[0].tip).toBe(list.entries[0].tip.id);
  });
});

describe("wordsToAvoid", () => {
  it("finds a phrase at the moment it starts, ignoring case and punctuation", () => {
    const found = wordsToAvoid(say("Well, I don't know, maybe React."), "en");
    expect(found).toEqual([expect.objectContaining({ key: "dont_know", text: "i don't know", startMs: 300 })]);
    expect(found[0].tip).toBe(list.entries.find((entry) => entry.key === "dont_know")!.tip.en);
  });

  it("finds Indonesian phrases in an English session and gives the tip in the session language", () => {
    const found = wordsToAvoid(say("Jujur saja saya cuma mahasiswa"), "id");
    expect(found.map((word) => word.key)).toEqual(["honestly", "only_just"]);
    expect(found[0].tip).toBe(list.entries.find((entry) => entry.key === "honestly")!.tip.id);
  });

  it("counts each kind of phrase once, at its first moment", () => {
    const found = wordsToAvoid(say("kind of fast and sort of late and kind of new"), "en");
    expect(found).toEqual([expect.objectContaining({ key: "vague", startMs: 0 })]);
  });

  it("matches whole words only", () => {
    expect(wordsToAvoid(say("The brochure and the guard were kindly offered"), "en")).toEqual([]);
    expect(wordsToAvoid(say("Saya menggunakan gudang data"), "id")).toEqual([]);
  });

  it("finds nothing in an empty or missing answer", () => {
    expect(wordsToAvoid(null, "en")).toEqual([]);
    expect(wordsToAvoid({ words: [] }, "id")).toEqual([]);
  });
});
