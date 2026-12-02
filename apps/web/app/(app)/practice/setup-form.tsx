"use client";

import session from "@echocv/shared/session.json";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { useLocale } from "@/lib/i18n/client";
import { defineCopy } from "@/lib/i18n/locale";
import { METHOD_COPY } from "@/lib/method-copy";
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
    quota: "Sesi baru dihitung setelah analisis selesai. Analisis yang gagal tidak mengurangi kuota.",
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
    quota: "A session only counts once its analysis is finished. A failed analysis does not use your quota.",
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

export function SetupForm({ enums, quick, language }: { enums: SetupEnums; quick: boolean; language: string }) {
  const router = useRouter();
  const locale = useLocale();
  const t = COPY[locale];
  const [choices, setChoices] = useState<Choices>({ language, mode: "live" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (field: Field) => (value: string) => setChoices((c) => ({ ...c, [field]: value }));
  const missing = !choices.role || !choices.level || (!quick && !choices.question_set);
  const questions = quick ? session.quickStartQuestions : session.questionsPerSession;
  const minutes = Math.ceil((questions * (session.prepSeconds + session.maxAnswerSeconds)) / 60);
  const selectedRole = roleExplanation(choices.role, locale);
  const selectedLevel = levelExplanation(choices.level, locale);
  const selectedSet = questionSetExplanation(choices.question_set, choices.role, locale);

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
      body: JSON.stringify({ job_field: "IT", ...choices, quick_start: quick }),
    }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as { id?: string } | null;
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
        <div className="flex flex-col gap-3">
          <ChoiceGroup
            name="role"
            label={t.role}
            options={enums.roles.map((r) => [r, roleExplanation(r, locale)?.label ?? r])}
            value={choices.role}
            onChange={set("role")}
          />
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
                const copy = questionSetExplanation(q, choices.role, locale);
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
        />
      </div>

      <aside className="flex flex-col gap-4 self-start border-t border-ink-primary pt-4 lg:sticky lg:top-12 lg:w-[340px]">
        <h2 className="text-h2">{t.summary}</h2>
        <dl className="flex flex-col gap-3">
          <SummaryItem label={t.summaryRole} value={selectedRole?.label ?? choices.role} empty={t.notChosen} />
          <SummaryItem label={t.summaryLevel} value={selectedLevel?.label} empty={t.notChosen} />
          <SummaryItem label={t.summarySet} value={quick ? t.quickSet : selectedSet?.label} empty={t.notChosen} />
          <SummaryItem
            label={t.summaryLanguage}
            value={choices.language && LANGUAGES[choices.language]}
            empty={t.notChosen}
          />
          <SummaryItem label={t.summaryMode} value={choices.mode === "live" ? "Live" : t.upload} empty={t.notChosen} />
          <SummaryItem label={t.duration} value={t.durationValue(questions, minutes)} empty={t.notChosen} />
        </dl>
        {error && (
          <p role="alert" className="text-body-sm text-ink-danger">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className={buttonVariants({ className: "w-full" })}>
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
