import aliases from "../../../../shared/questions/role-aliases.json";

export const ROLE_MIN_LENGTH = 2;
export const ROLE_MAX_LENGTH = 80;

const ALLOWED = /^[\p{L}\p{N} .,&/+#()'’-]+$/u;
const KNOWN_ROLES = Object.keys(aliases);

export function normalizeRole(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const text = input.replace(/\s+/g, " ").trim();
  if (text.length < ROLE_MIN_LENGTH || text.length > ROLE_MAX_LENGTH) return null;
  return ALLOWED.test(text) ? text : null;
}

function words(text: string): string {
  return ` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
}

export function closestRole(role: string | null | undefined): string | null {
  if (!role) return null;
  const exact = KNOWN_ROLES.find((known) => known.toLowerCase() === role.trim().toLowerCase());
  if (exact) return exact;
  const padded = words(role);
  let best: string | null = null;
  let bestScore = 0;
  for (const known of KNOWN_ROLES) {
    const score = (aliases as Record<string, string[]>)[known].filter((alias) => padded.includes(words(alias))).length;
    if (score > bestScore) {
      best = known;
      bestScore = score;
    }
  }
  return best;
}
