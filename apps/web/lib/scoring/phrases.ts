import type { SpeechMetrics } from "@/lib/db/speech";

export type SpokenToken = { text: string; startMs: number };

export function phraseTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/['’`]/g, "")
    .split(/[^\p{L}\p{N}#+]+/u)
    .filter(Boolean);
}

export function spokenTokens(speech: Pick<SpeechMetrics, "words"> | null): SpokenToken[] {
  return (speech?.words ?? []).flatMap((word) => phraseTokens(word.text).map((text) => ({ text, startMs: word.startMs })));
}

export function findPhrase(tokens: SpokenToken[], phrase: string[]): SpokenToken | null {
  if (phrase.length === 0) return null;
  for (let start = 0; start + phrase.length <= tokens.length; start++) {
    if (phrase.every((part, offset) => tokens[start + offset].text === part)) return tokens[start];
  }
  return null;
}
