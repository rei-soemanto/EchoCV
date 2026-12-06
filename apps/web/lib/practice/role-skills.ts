import roleSkills from "../../../../shared/questions/role-skills.json";

type Entry = { postings: number; skills: { skill: string; share: number }[] };

const ENTRIES = Object.entries(roleSkills.roles as Record<string, Entry>);

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

export function skillsForRole(role: string, limit = 8): string[] {
  const wanted = new Set(tokens(role));
  let best: Entry | null = null;
  let bestScore = 0;
  for (const [name, entry] of ENTRIES) {
    if (entry.postings === 0) continue;
    const parts = tokens(name);
    const score = parts.filter((part) => wanted.has(part)).length / parts.length;
    if (score > bestScore) {
      best = entry;
      bestScore = score;
    }
  }
  return bestScore >= 0.5 && best ? best.skills.slice(0, limit).map((item) => item.skill) : [];
}
