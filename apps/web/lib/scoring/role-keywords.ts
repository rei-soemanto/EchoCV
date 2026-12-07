import keywords from "@echocv/shared/questions/role-keywords.json";
import rubric from "@echocv/shared/rubric.json";

import type { Language } from "@/lib/db/sessions";
import type { SpeechMetrics } from "@/lib/db/speech";
import { skillsForRole } from "@/lib/practice/role-skills";

import { findPhrase, phraseTokens, spokenTokens } from "./phrases";

type Term = { id: string; en: string; also: string[] };

export type RoleKeyword = { skill: string; label: string; forms: string[][] };
export type KeywordSession = { role?: string | null; job_field?: string | null; question_set?: string | null };
export type KeywordCheck = { keywords: string[]; used: string[]; missing: string[]; missed: boolean };

const TERMS = keywords.terms as Record<string, Term>;
const ROLE_NAMES = new Map(Object.entries(keywords.roles).map(([role, name]) => [role.toLowerCase(), name]));
const RULES = rubric.roleKeywords;

function keywordFor(skill: string, language: Language): RoleKeyword {
  const term = TERMS[skill];
  const spoken = term ? [skill, term.id, term.en, ...term.also] : [skill];
  const forms = [...new Set(spoken.map((form) => phraseTokens(form).join(" ")))].filter(Boolean).map((form) => form.split(" "));
  return { skill, label: term ? term[language] : skill, forms };
}

export function roleKeywords(role: string, field: string, language: Language, limit = RULES.limit): RoleKeyword[] {
  const name = ROLE_NAMES.get(role.trim().toLowerCase()) ?? role;
  return skillsForRole(name, field, limit).map((skill) => keywordFor(skill, language));
}

export function keywordCheck(
  speech: Pick<SpeechMetrics, "words"> | null,
  session: KeywordSession,
  language: Language,
): KeywordCheck | null {
  if (!session.role || !session.question_set || !RULES.questionSets.includes(session.question_set)) return null;
  const wanted = roleKeywords(session.role, session.job_field ?? "", language);
  if (wanted.length === 0) return null;
  const tokens = spokenTokens(speech);
  const used = wanted.filter((keyword) => keyword.forms.some((form) => findPhrase(tokens, form) !== null));
  const missing = wanted.filter((keyword) => !used.includes(keyword));
  return {
    keywords: wanted.map((keyword) => keyword.label),
    used: used.map((keyword) => keyword.label),
    missing: missing.map((keyword) => keyword.label),
    missed: used.length < RULES.minUsed,
  };
}
