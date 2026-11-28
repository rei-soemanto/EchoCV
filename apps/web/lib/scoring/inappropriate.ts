import words from "@echocv/shared/inappropriate-words.json";
import type { SpeechMetrics } from "@/lib/db/speech";

const WORDS = new Set([...words.id, ...words.en]);

export type FlaggedWord = { text: string; startMs: number };

export function normalizeWord(text: string): string {
  return text.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
}

export function inappropriateWords(speech: Pick<SpeechMetrics, "words"> | null): FlaggedWord[] {
  return (speech?.words ?? [])
    .map((word) => ({ text: normalizeWord(word.text), startMs: word.startMs }))
    .filter((word) => WORDS.has(word.text));
}
