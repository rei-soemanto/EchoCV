import config from "@echocv/shared/auth.json";

export type Strength = "very_weak" | "weak" | "fair" | "hard" | "very_hard";
export type RuleId = "length" | "lower" | "upper" | "number" | "symbol" | "guessable";

export type PasswordReport = {
  rules: { id: RuleId; ok: boolean }[];
  seconds: number;
  strength: Strength;
  score: number;
  acceptable: boolean;
};

const GUESSES_PER_SECOND = 1e10;
const MINUTE = 60;
const HOUR = 3600;
const DAY = 86_400;
const YEAR = 31_536_000;
const DICTIONARY_BITS = 13;

const LEVELS: [Strength, number][] = [
  ["very_weak", HOUR],
  ["weak", 30 * DAY],
  ["fair", YEAR],
  ["hard", 100 * YEAR],
];

export const MINIMUM_STRENGTH: Strength = "hard";
const ORDER: Strength[] = ["very_weak", "weak", "fair", "hard", "very_hard"];

const COMMON = [
  "password", "passw0rd", "qwerty", "qwertyuiop", "asdfgh", "asdf", "zxcvbn", "letmein", "welcome", "admin", "login",
  "iloveyou", "monkey", "dragon", "master", "sunshine", "princess", "football", "baseball", "shadow", "superman",
  "batman", "trustno", "freedom", "whatever", "secret", "summer", "winter", "spring", "autumn", "january", "february",
  "march", "april", "june", "july", "august", "september", "october", "november", "december", "monday", "friday",
  "sunday", "hello", "welcome", "computer", "internet", "interview", "echocv", "indonesia", "surabaya", "jakarta",
  "bandung", "ciputra", "garuda", "merdeka", "rahasia", "sayang", "cintaku", "bismillah", "kucing", "bagus", "sandi",
  "katasandi", "kata", "123456", "1234", "0000", "1111", "abcd", "abc123", "qazwsx", "google", "facebook", "mario",
];

const LEET: Record<string, string> = { "0": "o", "1": "l", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s", "!": "i" };

const isLower = (c: string) => c >= "a" && c <= "z";
const isUpper = (c: string) => c >= "A" && c <= "Z";
const isDigit = (c: string) => c >= "0" && c <= "9";
const hasMatch = (password: string, test: (c: string) => boolean) => Array.from(password).some(test);

function poolSize(text: string) {
  const symbols = hasMatch(text, (c) => !isLower(c) && !isUpper(c) && !isDigit(c));
  return (
    (hasMatch(text, isLower) ? 26 : 0) +
    (hasMatch(text, isUpper) ? 26 : 0) +
    (hasMatch(text, isDigit) ? 10 : 0) +
    (symbols ? 33 : 0) || 1
  );
}

function effectiveLength(text: string) {
  const chars = Array.from(text);
  let total = 0;
  let step = 0;
  chars.forEach((char, i) => {
    if (i === 0) return void (total += 1);
    const diff = char.codePointAt(0)! - chars[i - 1].codePointAt(0)!;
    if (diff === 0) total += 0.1;
    else if (Math.abs(diff) === 1) total += diff === step ? 0.25 : 1;
    else total += 1;
    step = diff;
  });
  return total;
}

function guessableSpan(password: string, email: string) {
  const lowered = Array.from(password.toLowerCase())
    .map((c) => LEET[c] ?? c)
    .join("");
  const local = email.split("@")[0]?.toLowerCase() ?? "";
  const words = local.length >= 4 ? [...COMMON, local] : COMMON;
  let best: { start: number; end: number } | null = null;
  for (const word of words) {
    const start = lowered.indexOf(word);
    if (start < 0) continue;
    const end = start + word.length;
    if (!best || end - start > best.end - best.start) best = { start, end };
  }
  return best;
}

function repeatedUnit(password: string) {
  const chars = Array.from(password);
  for (let size = 1; size <= chars.length / 2; size++) {
    const unit = chars.slice(0, size).join("");
    if (chars.length % size === 0 && unit.repeat(chars.length / size) === password) return unit;
  }
  return password;
}

function bitsOf(password: string, email: string): { bits: number; guessable: boolean } {
  const unit = repeatedUnit(password);
  if (unit !== password) return { ...bitsOf(unit, email), guessable: true };
  const span = guessableSpan(password, email);
  if (!span) return { bits: effectiveLength(password) * Math.log2(poolSize(password)), guessable: false };
  const rest = password.slice(0, span.start) + password.slice(span.end);
  const bits = DICTIONARY_BITS + (rest ? effectiveLength(rest) * Math.log2(poolSize(rest)) : 0);
  return { bits, guessable: true };
}

export function evaluatePassword(password: string, email = ""): PasswordReport {
  const { bits, guessable } = bitsOf(password, email);
  const seconds = Math.max(0, 2 ** (bits - 1)) / GUESSES_PER_SECOND;
  const found = LEVELS.find(([, limit]) => seconds < limit);
  const strength: Strength = password ? (found?.[0] ?? "very_hard") : "very_weak";
  const rules: PasswordReport["rules"] = [
    { id: "length", ok: Array.from(password).length >= config.passwordMinLength },
    { id: "lower", ok: hasMatch(password, isLower) },
    { id: "upper", ok: hasMatch(password, isUpper) },
    { id: "number", ok: hasMatch(password, isDigit) },
    { id: "symbol", ok: hasMatch(password, (c) => !isLower(c) && !isUpper(c) && !isDigit(c) && c.trim() !== "") },
    { id: "guessable", ok: Boolean(password) && !guessable },
  ];
  const score = password ? ORDER.indexOf(strength) + 1 : 0;
  const acceptable = rules.every((rule) => rule.ok) && ORDER.indexOf(strength) >= ORDER.indexOf(MINIMUM_STRENGTH);
  return { rules, seconds, strength, score, acceptable };
}

type Units = { instantly: string; seconds: string; minutes: string; hours: string; days: string; months: string; years: string; centuries: string; over: string };

const UNITS: Record<"id" | "en", Units> = {
  id: { instantly: "seketika", seconds: "detik", minutes: "menit", hours: "jam", days: "hari", months: "bulan", years: "tahun", centuries: "abad", over: "lebih dari 1.000 tahun" },
  en: { instantly: "instantly", seconds: "seconds", minutes: "minutes", hours: "hours", days: "days", months: "months", years: "years", centuries: "centuries", over: "more than 1,000 years" },
};

export function formatCrackTime(seconds: number, locale: "id" | "en"): string {
  const u = UNITS[locale];
  const part = (value: number, unit: string) => `${Math.max(1, Math.round(value))} ${unit}`;
  if (seconds < 1) return u.instantly;
  if (seconds < MINUTE) return part(seconds, u.seconds);
  if (seconds < HOUR) return part(seconds / MINUTE, u.minutes);
  if (seconds < DAY) return part(seconds / HOUR, u.hours);
  if (seconds < 30 * DAY) return part(seconds / DAY, u.days);
  if (seconds < YEAR) return part(seconds / (30 * DAY), u.months);
  if (seconds < 100 * YEAR) return part(seconds / YEAR, u.years);
  if (seconds < 1000 * YEAR) return part(seconds / (100 * YEAR), u.centuries);
  return u.over;
}
