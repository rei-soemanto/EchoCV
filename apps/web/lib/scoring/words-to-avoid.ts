import list from "@echocv/shared/questions/words-to-avoid.json";

import type { Language } from "@/lib/db/sessions";
import type { SpeechMetrics } from "@/lib/db/speech";

import { findPhrase, phraseTokens, spokenTokens } from "./phrases";

export type AvoidedWord = { key: string; text: string; startMs: number; tip: string };
export type AvoidTip = { key: string; label: string; tip: string };

const ENTRIES = list.entries.map((entry) => ({
  ...entry,
  phrases: [...entry.phrases.id, ...entry.phrases.en].map((phrase) => ({ phrase, tokens: phraseTokens(phrase) })),
}));

export function wordsToAvoidTips(language: Language): AvoidTip[] {
  return list.entries.map((entry) => ({ key: entry.key, label: entry.label[language], tip: entry.tip[language] }));
}

export function wordsToAvoid(speech: Pick<SpeechMetrics, "words"> | null, language: Language): AvoidedWord[] {
  const tokens = spokenTokens(speech);
  const found: AvoidedWord[] = [];
  for (const entry of ENTRIES) {
    let first: AvoidedWord | null = null;
    for (const { phrase, tokens: wanted } of entry.phrases) {
      const hit = findPhrase(tokens, wanted);
      if (hit && (!first || hit.startMs < first.startMs)) {
        first = { key: entry.key, text: phrase, startMs: hit.startMs, tip: entry.tip[language] };
      }
    }
    if (first) found.push(first);
  }
  return found.sort((a, b) => a.startMs - b.startMs);
}
