# Bilingual Interview Question Bank

MVP dataset of 81 bilingual (`id` and `en`) interview questions for EchoCV, stored in `shared/questions/bank.json`.

## Schema Contract

`bank.json` has three top-level fields:

- `version`: semantic version of the question bank (`"0.2.0"`).
- `enums`: canonical filter values aligned with `supabase/migrations/20261120000000_data_model.sql`:
  - `job_fields`: `["IT"]`
  - `levels`: `["internship", "fresh_graduate", "junior", "mid_level"]`
  - `languages`: `["id", "en"]`
  - `question_sets`: `["general", "behavioral", "role_specific"]` (note the SQL spelling `behavioral`)
  - `roles`: `["Backend developer", "Frontend developer", "Fullstack developer", "Mobile developer", "QA engineer", "Data / AI engineer", "UI/UX designer"]`
- `questions`: array of 81 question objects (`11` `general`, `11` `behavioral`, `59` `role_specific`), each containing:
  - `id`: stable string identifier (`q01` through `q81`). `q01`–`q12` match `docs/data-collection-protocol.md` verbatim and `q01`–`q30` remain unchanged across versions.
  - `question_set`: `"general" | "behavioral" | "role_specific"`
  - `category`: topic label (`"introduction"`, `"motivation"`, `"behavioral_star"`, `"situational"`, `"self_assessment"`, `"career_goals"`, `"work_style"`, `"technical"`, `"situational_technical"`)
  - `job_field`: `"IT"`
  - `roles`: `["all"]` for cross-role `general` and `behavioral` questions, or an explicit non-empty subset of `enums.roles` for `role_specific` questions
  - `levels`: non-empty subset of `enums.levels`
  - `prep_time_sec`: `15` (matches `UC-04` default 15-second preparation countdown)
  - `suggested_duration_sec`: `90` or `120` (strictly `<= 180` seconds max recording duration per `UC-04`)
  - `text`: `{ "id": "<Indonesian>", "en": "<English>" }` with both strings non-empty (`BR-30`)
  - `tags`: string array used for filtering and quick-start selection (only `q01` carries `"quick_start"`)

## Business Rules and Selection Behavior

- **Bilingual completeness (`BR-30`):** Every question provides both Indonesian (`text.id`) and English (`text.en`) prompts. Session text follows the immutable session `language` (`BR-26`).
- **Session question selection (`UC-02` / `api/sessions`):**
  - Default session setup selects **3 questions** matching the requested `(job_field, role, level, question_set)` where `question.roles` includes `"all"` or the requested `role`, and `question.levels` includes the requested `level`.
  - Quick-start flow (`UC-02 A1`, "Practise tell-me-about-yourself") selects the single question tagged `"quick_start"` (`q01`).
  - `session_questions` in Postgres stores a snapshot of the selected `question_id` and localized `question_text` in the chosen session language (`BR-26`).
- **Role/level coverage (`BR-03`):** Every `(role, level, question_set)` combination in `enums` (all 84 combinations across the 7 roles, 4 levels, and 3 question sets) yields at least 10 matching questions across every role, level, and set (including dedicated early-career `internship` / `fresh_graduate` and `junior` / `mid_level` prompts).

## Loading from `apps/web`

`shared/package.json` (owned by Rei) currently exports `vision-models.json`, `rubric.json`, `labels.json`, `speech.json`, and `schemas/*`. Until `"./questions/*": "./questions/*"` is added to `shared/package.json` by the maintainer, server-side API routes in `apps/web` (such as `app/api/sessions/route.ts`) can read the file directly with `node:fs`:

```ts
import { readFileSync } from "node:fs";
import { join } from "node:path";

const bankPath = join(process.cwd(), "../../shared/questions/bank.json");
const bank = JSON.parse(readFileSync(bankPath, "utf8"));
```

## Role and Question Set Explanations (`explanations.json`)

`shared/questions/explanations.json` confirms the 7 MVP IT roles in `bank.json` (`confirmed_roles`, `mvp_roles_confirmed: true`) and provides concise, non-jargon Indonesian (`id`) and English (`en`) copy (`label`, `description`, `best_for`) for the session setup page (`apps/web/app/(app)/practice/setup-form.tsx`):

- `question_sets`: explanations for `"general"`, `"behavioral"`, and `"role_specific"`.
- `roles`: explanations for all 7 roles in `bank.enums.roles`.
- `role_specific_sets`: per-role technical track descriptions across all 7 roles (completing the 9-set breakdown: 1 `general` + 1 `behavioral` + 7 `role_specific` tracks).
- `quick_start`: copy for the 1-question `/practice?quick=1` flow.
- `levels`: explanations for `"internship"`, `"fresh_graduate"`, `"junior"`, and `"mid_level"`.

## Role Keywords (`role-keywords.json`)

A role's keywords are its most requested skills in `role-skills.json` (collected from public job postings by `tools/job-scraper`). `role-keywords.json` adds what the report needs to use them in both languages:

- `terms`: for every skill in `role-skills.json`, its name in Indonesian (`id`) and English (`en`) and the other spoken forms (`also`) that count as using it, for example `basis data` and `query` for `sql`. A skill missing here is matched and shown by its own name.
- `roles`: bank roles whose name differs from the scraped role they use (`Data / AI engineer` uses `data scientist`).

In a session whose question set is listed in `shared/rubric.json` (`roleKeywords.questionSets`), an answer that uses fewer than `minUsed` of the role's top `limit` keywords gets a report note naming up to `maxNamed` of them, and its relevance goes down by `relevancePenalty`. Matching is on whole words, in either language (`BR-27`). A role with no collected skills is not checked.

## Words to Avoid (`words-to-avoid.json`)

`entries` lists words and phrases that weaken an interview answer. Each entry has a `key`, a short `label` and a kind `tip` in Indonesian and English, and the `phrases` in both languages that count. The practice setup page and the report show the list as tips. A phrase heard in an answer is marked at its moment with its tip, and each entry heard lowers relevance by `wordsToAvoid.relevancePenaltyEach` up to `relevancePenaltyMax` (`shared/rubric.json`). Filler words (`shared/labels.json`) and swear words (`shared/inappropriate-words.json`) are handled elsewhere and are not repeated here. The list is a first draft: review it before relying on it.
