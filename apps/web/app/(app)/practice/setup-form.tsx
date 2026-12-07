"use client";

import session from "@echocv/shared/session.json";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { IndustryField } from "@/components/industry-field";

import { buttonVariants } from "@/components/ui/button";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { useLocale } from "@/lib/i18n/client";
import { defineCopy } from "@/lib/i18n/locale";
import { METHOD_COPY } from "@/lib/method-copy";
import { formatPlanTime, sessionsLeft, type PlanUsage, type SessionMode } from "@/lib/plans";
import { closestRole, normalizeField, ROLE_MAX_LENGTH, normalizeRole } from "@/lib/practice/role";
import { TextField } from "@/components/ui/text-field";
import { levelExplanation, questionSetExplanation, roleExplanation } from "@/lib/practice/setup";

const LANGUAGES: Record<string, string> = { id: "Bahasa Indonesia", en: "English" };

const COPY = defineCopy({
  id: {
    modes: { live: "Live: rekam sekarang", upload: "Unggah: rekaman video" } as Record<string, string>,
    notChosen: "Belum dipilih",
    missingQuick: "Pilih peran dan tingkat pengalaman dulu.",
    missing: "Pilih peran, tingkat pengalaman dan set pertanyaan dulu.",
    expired: "Sesi masuk Anda berakhir. Masuk lagi untuk melanjutkan.",
    noQuestions: "Belum ada pertanyaan untuk pilihan ini. Coba set pertanyaan atau tingkat lain.",
    failed: "Sesi belum bisa dibuat. Periksa koneksi internet, lalu coba lagi.",
    role: "Peran yang dilamar",
    roleHint: "Ketik peran apa pun yang Anda lamar, atau ketuk salah satu saran di bawah.",
    roleSuggestions: "Saran peran",
    rolePlaceholder: "Ketik peran, misalnya Frontend developer",
    roleInvalid: "Tulis 2 sampai 80 huruf atau angka.",
    roleMatched: (role: string) => `Pertanyaan teknis diambil dari peran terdekat: ${role}.`,
    roleGeneral: "Peran ini belum punya pertanyaan khusus, jadi pertanyaan teknis yang berlaku untuk banyak peran IT dipakai.",
    level: "Tingkat pengalaman",
    set: "Set pertanyaan",
    setHint: "Pertanyaan disusun sesuai peran dan tingkat Anda.",
    bestFor: "Cocok untuk",
    language: "Bahasa wawancara",
    languageHint: "Bahasa pertanyaan dan penilaian sesi ini. Tampilan EchoCV tetap memakai bahasa pilihan Anda.",
    mode: "Mode latihan",
    modeHint: "Mode Live memakai kamera dan mikrofon. Mode Unggah memakai rekaman yang sudah Anda punya.",
    summary: "Ringkasan sesi",
    summaryRole: "Peran",
    summaryLevel: "Tingkat",
    summarySet: "Set",
    summaryLanguage: "Bahasa",
    summaryMode: "Mode",
    duration: "Perkiraan durasi",
    durationValue: (questions: number, minutes: number) => `${questions} pertanyaan, maks. ${minutes} menit`,
    quickSet: "Perkenalan diri",
    upload: "Unggah",
    preparing: "Menyiapkan sesi…",
    toUpload: "Lanjut ke unggah",
    toCalibration: "Lanjut ke kalibrasi",
    quota: "Setiap sesi yang dimulai mengurangi kuota paket Anda, termasuk latihan cepat dan sesi yang tidak selesai.",
    modeNames: { live: "Live", upload: "Unggah" } as Record<SessionMode, string>,
    left: (mode: string, left: number, limit: number) => `${mode}: ${left} dari ${limit} sesi tersisa`,
    notIncluded: (mode: string) => `${mode}: tidak termasuk di paket Anda`,
    usedUp: (mode: string, date: string) => `Sesi ${mode} di paket Anda sudah habis sampai ${date} WIB.`,
    notInPlan: (mode: string) => `Mode ${mode} tidak termasuk di paket Anda.`,
    summaryLeft: "Sisa sesi mode ini",
    seePlans: "Lihat paket",
  },
  en: {
    modes: { live: "Live: record now", upload: "Upload: a video recording" } as Record<string, string>,
    notChosen: "Not chosen yet",
    missingQuick: "Choose a role and an experience level first.",
    missing: "Choose a role, an experience level and a question set first.",
    expired: "Your sign-in has expired. Sign in again to continue.",
    noQuestions: "There are no questions for this choice yet. Try another question set or level.",
    failed: "The session could not be created. Check your internet connection, then try again.",
    role: "Role you are applying for",
    roleHint: "Type any role you are applying for, or tap one of the suggestions below.",
    roleSuggestions: "Suggested roles",
    rolePlaceholder: "Type a role, for example Frontend developer",
    roleInvalid: "Write 2 to 80 letters or numbers.",
    roleMatched: (role: string) => `Technical questions come from the closest role: ${role}.`,
    roleGeneral: "This role has no dedicated questions yet, so technical questions that apply to many IT roles are used.",
    level: "Experience level",
    set: "Question set",
    setHint: "Questions are picked for your role and level.",
    bestFor: "Best for",
    language: "Interview language",
    languageHint: "The language of this session's questions and scoring. EchoCV's interface keeps your chosen language.",
    mode: "Practice mode",
    modeHint: "Live mode uses your camera and microphone. Upload mode uses a recording you already have.",
    summary: "Session summary",
    summaryRole: "Role",
    summaryLevel: "Level",
    summarySet: "Set",
    summaryLanguage: "Language",
    summaryMode: "Mode",
    duration: "Estimated length",
    durationValue: (questions: number, minutes: number) =>
      `${questions} question${questions === 1 ? "" : "s"}, up to ${minutes} minutes`,
    quickSet: "Introduce yourself",
    upload: "Upload",
    preparing: "Preparing the session…",
    toUpload: "Continue to upload",
    toCalibration: "Continue to calibration",
    quota: "Every session you start uses your plan's quota, including quick practice and sessions you do not finish.",
    modeNames: { live: "Live", upload: "Upload" } as Record<SessionMode, string>,
    left: (mode: string, left: number, limit: number) => `${mode}: ${left} of ${limit} sessions left`,
    notIncluded: (mode: string) => `${mode}: not included in your plan`,
    usedUp: (mode: string, date: string) => `You have used all ${mode} sessions in your plan until ${date} WIB.`,
    notInPlan: (mode: string) => `${mode} mode is not included in your plan.`,
    summaryLeft: "Sessions left in this mode",
    seePlans: "See plans",
  },
});

type Field = "role" | "level" | "question_set" | "language" | "mode";
type Choices = Partial<Record<Field, string>>;

function SummaryItem({ label, value, empty }: { label: string; value?: string; empty: string }) {
  return (
    <div className="text-body-sm flex justify-between gap-4 border-b border-border-default pb-3">
      <dt className="text-ink-secondary">{label}</dt>
      <dd className="text-right">{value ?? empty}</dd>
    </div>
  );
}

export type SetupEnums = { roles: string[]; levels: string[]; question_sets: string[] };

const MODES: SessionMode[] = ["live", "upload"];

export function SetupForm({
  enums,
  quick,
  initialRole,
  field: profileField,
  language,
  usage,
}: {
  enums: SetupEnums;
  quick: boolean;
  initialRole?: string;
  field: string;
  language: string;
  usage: PlanUsage | null;
}) {
  const router = useRouter();
  const locale = useLocale();
  const t = COPY[locale];
  const [spent, setSpent] = useState<SessionMode[]>([]);
  const blocked = MODES.filter((mode) => spent.includes(mode) || sessionsLeft(usage, mode) === 0);
  const [choices, setChoices] = useState<Choices>({
    ...(initialRole ? { role: initialRole } : {}),
    language,
    mode: blocked.includes("live") && !blocked.includes("upload") ? "upload" : "live",
  });
  const [field, setField] = useState(profileField);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (field: Field) => (value: string) => setChoices((c) => ({ ...c, [field]: value }));
  const roleText = normalizeRole(choices.role);
  const matchedRole = closestRole(roleText);
  const missing = !normalizeField(field) || !roleText || !choices.level || (!quick && !choices.question_set);
  const questions = quick ? session.quickStartQuestions : session.questionsPerSession;
  const minutes = Math.ceil((questions * (session.prepSeconds + session.maxAnswerSeconds)) / 60);
  const selectedRole = roleExplanation(matchedRole, locale);
  const selectedLevel = levelExplanation(choices.level, locale);
  const selectedSet = questionSetExplanation(choices.question_set, matchedRole, locale);
  const mode = (choices.mode === "upload" ? "upload" : "live") as SessionMode;
  const modeBlocked = blocked.includes(mode);
  const until = formatPlanTime(usage?.window_end ?? null, locale) ?? "";
  const blockedText =
    usage && usage[mode].limit === 0 ? t.notInPlan(t.modeNames[mode]) : t.usedUp(t.modeNames[mode], until);
  const modeLeft = sessionsLeft(usage, mode);

  async function start(event: React.FormEvent) {
    event.preventDefault();
    if (missing) {
      setError(quick ? t.missingQuick : t.missing);
      return;
    }
    setBusy(true);
    setError(null);
    const res = await fetch("/api/sessions", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...choices, job_field: normalizeField(field), role: roleText, quick_start: quick }),
    }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as { id?: string; code?: string } | null;
    if (res?.status === 403 && body?.code === "limit_reached") {
      setBusy(false);
      setSpent((current) => [...current, mode]);
      return;
    }
    if (!res?.ok || !body?.id) {
      setBusy(false);
      setError(res?.status === 401 ? t.expired : res?.status === 422 ? t.noQuestions : t.failed);
      return;
    }
    router.push(choices.mode === "live" ? `/practice/check?session=${body.id}` : `/upload?session=${body.id}`);
  }

  return (
    <form onSubmit={start} className="flex flex-col gap-16 lg:flex-row">
      <div className="flex min-w-0 flex-1 flex-col gap-8">
        <IndustryField value={field} onChange={setField} />
        <div className="flex flex-col gap-3">
          <TextField
            label={t.role}
            name="role"
            value={choices.role ?? ""}
            onChange={(event) => set("role")(event.target.value)}
            maxLength={ROLE_MAX_LENGTH}
            autoComplete="off"
            placeholder={t.rolePlaceholder}
            hint={t.roleHint}
            error={choices.role && !roleText ? t.roleInvalid : null}
          />
          <div role="group" aria-label={t.roleSuggestions} className="flex flex-wrap gap-2">
            {(normalizeField(field) === "IT" ? enums.roles : []).map((role) => {
              const chosen = roleText?.toLowerCase() === role.toLowerCase();
              return (
                <button
                  key={role}
                  type="button"
                  aria-pressed={chosen}
                  onClick={() => set("role")(role)}
                  className={`text-body-sm min-h-9 cursor-pointer rounded-full border-2 border-ink-primary px-3 transition-colors duration-200 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none motion-reduce:transition-none ${
                    chosen ? "bg-surface-accent text-ink-on-accent" : "bg-surface-card hover:bg-pop-mint"
                  }`}
                >
                  {roleExplanation(role, locale)?.label ?? role}
                </button>
              );
            })}
          </div>
          {roleText && normalizeField(field) === "IT" && (
            <p className="text-body-sm text-ink-secondary">
              {matchedRole ? (matchedRole.toLowerCase() === roleText.toLowerCase() ? null : t.roleMatched(matchedRole)) : t.roleGeneral}
            </p>
          )}
          {selectedRole && (
            <div className="text-body-sm flex flex-col gap-1 border-l-2 border-border-strong pl-4 text-ink-secondary">
              <p>{selectedRole.description}</p>
              <p>
                {t.bestFor}: {selectedRole.best_for}
              </p>
            </div>
          )}
        </div>
        <div className="flex flex-col gap-3">
          <ChoiceGroup
            name="level"
            label={t.level}
            options={enums.levels.map((l) => [l, levelExplanation(l, locale)?.label ?? l])}
            value={choices.level}
            onChange={set("level")}
          />
          {selectedLevel && (
            <div className="text-body-sm flex flex-col gap-1 border-l-2 border-border-strong pl-4 text-ink-secondary">
              <p>{selectedLevel.description}</p>
              <p>
                {t.bestFor}: {selectedLevel.best_for}
              </p>
            </div>
          )}
        </div>
        {!quick && (
          <div className="flex flex-col gap-3">
            <ChoiceGroup
              name="question_set"
              label={t.set}
              hint={t.setHint}
              options={enums.question_sets.map((q) => {
                const copy = questionSetExplanation(q, matchedRole, locale);
                return [q, copy?.label ?? q, copy?.description];
              })}
              value={choices.question_set}
              onChange={set("question_set")}
            />
            {selectedSet && (
              <p className="text-body-sm border-l-2 border-border-strong pl-4 text-ink-secondary">
                {t.bestFor}: {selectedSet.best_for}
              </p>
            )}
          </div>
        )}
        <ChoiceGroup
          name="language"
          label={t.language}
          hint={t.languageHint}
          options={Object.entries(LANGUAGES)}
          value={choices.language}
          onChange={set("language")}
        />
        <ChoiceGroup
          name="mode"
          label={t.mode}
          hint={t.modeHint}
          options={Object.entries(t.modes)}
          value={choices.mode}
          onChange={set("mode")}
          disabled={blocked}
        />
        {usage && (
          <ul className="text-body-sm -mt-4 flex flex-col gap-1 text-ink-secondary">
            {MODES.map((item) => (
              <li key={item}>
                {usage[item].limit > 0
                  ? t.left(t.modeNames[item], sessionsLeft(usage, item) ?? 0, usage[item].limit)
                  : t.notIncluded(t.modeNames[item])}
              </li>
            ))}
          </ul>
        )}
      </div>

      <aside className="flex flex-col gap-4 self-start border-t border-ink-primary pt-4 lg:sticky lg:top-12 lg:w-[340px]">
        <h2 className="text-h2">{t.summary}</h2>
        <dl className="flex flex-col gap-3">
          <SummaryItem label={t.summaryRole} value={roleText ?? undefined} empty={t.notChosen} />
          <SummaryItem label={t.summaryLevel} value={selectedLevel?.label} empty={t.notChosen} />
          <SummaryItem label={t.summarySet} value={quick ? t.quickSet : selectedSet?.label} empty={t.notChosen} />
          <SummaryItem
            label={t.summaryLanguage}
            value={choices.language && LANGUAGES[choices.language]}
            empty={t.notChosen}
          />
          <SummaryItem label={t.summaryMode} value={choices.mode === "live" ? "Live" : t.upload} empty={t.notChosen} />
          <SummaryItem label={t.duration} value={t.durationValue(questions, minutes)} empty={t.notChosen} />
          {usage && modeLeft !== null && (
            <SummaryItem label={t.summaryLeft} value={`${modeLeft} / ${usage[mode].limit}`} empty={t.notChosen} />
          )}
        </dl>
        {modeBlocked && (
          <div role="alert" className="text-body-sm flex flex-col items-start gap-2 bg-warning-bg px-4 py-3">
            <p>{blockedText}</p>
            <Link href="/plans" className={buttonVariants({ variant: "link", size: "text" })}>
              {t.seePlans}
            </Link>
          </div>
        )}
        {error && (
          <p role="alert" className="text-body-sm text-ink-danger">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy || modeBlocked} className={buttonVariants({ className: "w-full" })}>
          <Image src="/icons/arrow-right.svg" alt="" width={20} height={20} />
          {busy ? t.preparing : choices.mode === "upload" ? t.toUpload : t.toCalibration}
        </button>
        <p className="text-body-sm text-ink-secondary">{t.quota}</p>
        <p className="text-body-sm text-ink-secondary">{METHOD_COPY[locale].style}</p>
        <p className="text-body-sm text-ink-secondary">{METHOD_COPY[locale].star}</p>
      </aside>
    </form>
  );
}
