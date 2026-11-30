"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { ChoiceGroup } from "@/components/ui/choice-group";
import { ConsentRow } from "@/components/ui/consent-row";
import { DateFields } from "@/components/ui/date-fields";
import { TextField } from "@/components/ui/text-field";
import { MINIMUM_AGE } from "@/lib/age";
import { birthDateError, saveProfile, SIGN_IN_PATH, signOut, type ProfileForm } from "@/lib/auth";
import { useLocale, useSetLocale } from "@/lib/i18n/client";
import { defineCopy, isLocale } from "@/lib/i18n/locale";

const COPY = defineCopy({
  id: {
    steps: [
      { title: "Siapa nama Anda?", intro: "Nama ini tampil di laporan latihan Anda." },
      { title: "Kapan Anda lahir?", intro: "Kami memakainya hanya untuk memastikan usia Anda." },
      { title: "Ceritakan sedikit tentang Anda", intro: "Kami memakai ini untuk memilih pertanyaan latihan yang sesuai." },
      { title: "Bahasa dan privasi", intro: "Pilih bahasa wawancara, lalu setujui pemrosesan rekaman latihan Anda." },
    ],
    statuses: [
      ["student", "Mahasiswa"],
      ["fresh_graduate", "Lulusan baru"],
      ["employed", "Sudah bekerja"],
      ["looking_for_work", "Mencari kerja"],
    ] as [string, string][],
    jobFields: [["IT", "Teknologi informasi"]] as [string, string][],
    step: (n: number, total: number) => `Langkah ${n} dari ${total}`,
    noName: "Isi nama Anda.",
    noStatus: "Pilih status Anda.",
    noConsent: "Izin analisis wajib agar laporan dapat dibuat.",
    signOutFailed: "Belum bisa keluar. Coba lagi.",
    name: "Nama",
    namePlaceholder: "Nama lengkap",
    nameHint: "Nama ini tampil di laporan Anda.",
    birth: "Tanggal lahir",
    birthHint: (age: number) => `Pengguna harus berusia ${age} tahun atau lebih.`,
    status: "Status Anda",
    field: "Bidang atau industri",
    fieldHint: "Saat ini EchoCV baru punya pertanyaan untuk bidang ini.",
    language: "Bahasa wawancara",
    languageHint: "Tampilan EchoCV juga memakai bahasa ini. Anda bisa menggantinya kapan saja.",
    privacy: "Privasi Anda",
    analysis: "Analisis jawaban latihan (wajib)",
    analysisText: "Agar laporan dapat dibuat. Mode Live: video Anda dianalisis di perangkat dan tidak dikirim ke server.",
    training: "Pelatihan model (opsional)",
    trainingText: "Audio jawaban Anda boleh disimpan untuk melatih model EchoCV. Tanpa izin ini, audio dihapus otomatis 7 hari setelah dianalisis.",
    hr: "Penilaian oleh praktisi HR (opsional)",
    hrText: "Audio jawaban Anda boleh disimpan dan dinilai praktisi HR untuk menguji skor EchoCV.",
    next: "Lanjut",
    creating: "Membuat akun…",
    create: "Buat akun",
    back: "Kembali",
  },
  en: {
    steps: [
      { title: "What is your name?", intro: "This name appears on your practice reports." },
      { title: "When were you born?", intro: "We use it only to check your age." },
      { title: "Tell us a little about yourself", intro: "We use this to pick practice questions that fit you." },
      { title: "Language and privacy", intro: "Choose your interview language, then agree to how your practice recordings are processed." },
    ],
    statuses: [
      ["student", "Student"],
      ["fresh_graduate", "Fresh graduate"],
      ["employed", "Employed"],
      ["looking_for_work", "Looking for work"],
    ] as [string, string][],
    jobFields: [["IT", "Information technology"]] as [string, string][],
    step: (n: number, total: number) => `Step ${n} of ${total}`,
    noName: "Enter your name.",
    noStatus: "Choose your status.",
    noConsent: "Analysis consent is required to build your reports.",
    signOutFailed: "Could not sign out. Try again.",
    name: "Name",
    namePlaceholder: "Full name",
    nameHint: "This name appears on your reports.",
    birth: "Date of birth",
    birthHint: (age: number) => `Users must be ${age} or older.`,
    status: "Your status",
    field: "Field or industry",
    fieldHint: "For now, EchoCV only has questions for this field.",
    language: "Interview language",
    languageHint: "EchoCV's interface uses this language too. You can change it at any time.",
    privacy: "Your privacy",
    analysis: "Analysis of your practice answers (required)",
    analysisText: "Needed to build your reports. Live mode: your video is analysed on your device and never sent to the server.",
    training: "Model training (optional)",
    trainingText: "Your answer audio may be kept to train EchoCV's models. Without this consent, the audio is deleted automatically 7 days after analysis.",
    hr: "Rating by HR practitioners (optional)",
    hrText: "Your answer audio may be kept and rated by HR practitioners to test EchoCV's scores.",
    next: "Next",
    creating: "Creating your account…",
    create: "Create account",
    back: "Back",
  },
});

const LANGUAGES: [string, string][] = [
  ["id", "Bahasa Indonesia"],
  ["en", "English"],
];

export function SignUpForm({ next }: { next: string }) {
  const router = useRouter();
  const locale = useLocale();
  const setLocale = useSetLocale();
  const t = COPY[locale];
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<ProfileForm>({
    full_name: "",
    date_of_birth: "",
    status: "",
    job_field: "IT",
    preferred_language: locale,
    consents: { analysis: false, model_training: false, hr_rater_sharing: false },
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const firstStep = useRef(true);

  useEffect(() => {
    if (firstStep.current) firstStep.current = false;
    else heading.current?.focus();
  }, [step]);

  const set = (changes: Partial<ProfileForm>) => {
    setError(null);
    setForm((f) => ({ ...f, ...changes }));
  };
  const consent = (key: keyof ProfileForm["consents"]) => (checked: boolean) =>
    set({ consents: { ...form.consents, [key]: checked } });

  function chooseLanguage(preferred_language: string) {
    set({ preferred_language });
    if (isLocale(preferred_language)) setLocale(preferred_language);
  }

  function problem(): string | null {
    if (step === 0) return form.full_name.trim() ? null : t.noName;
    if (step === 1) return birthDateError(form.date_of_birth, new Date(), locale);
    if (step === 2) return form.status ? null : t.noStatus;
    return form.consents.analysis ? null : t.noConsent;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const message = problem();
    setError(message);
    if (message) return;
    if (step < t.steps.length - 1) {
      setStep(step + 1);
      return;
    }
    setBusy(true);
    const failure = await saveProfile(form, fetch, locale);
    if (failure) {
      setBusy(false);
      setError(failure);
      return;
    }
    router.replace(next);
    router.refresh();
  }

  async function back() {
    setError(null);
    if (step > 0) {
      setStep(step - 1);
      return;
    }
    if (await signOut()) router.replace(SIGN_IN_PATH);
    else setError(t.signOutFailed);
  }

  const fieldError = step < 2 ? error : null;

  return (
    <form onSubmit={submit} noValidate className="flex w-full max-w-[640px] flex-col gap-8">
      <div className="flex flex-col gap-2">
        <div className="flex gap-2" aria-hidden="true">
          {t.steps.map((s, i) => (
            <span key={i} className={`h-1 flex-1 rounded-full ${i <= step ? "bg-surface-accent" : "bg-border-default"}`} />
          ))}
        </div>
        <p className="text-body-sm text-ink-secondary">{t.step(step + 1, t.steps.length)}</p>
      </div>
      <h1 ref={heading} tabIndex={-1} className="text-h1 outline-none">
        {t.steps[step].title}
      </h1>
      <p className="text-body text-ink-secondary">{t.steps[step].intro}</p>

      {step === 0 && (
        <TextField
          label={t.name}
          name="name"
          autoComplete="name"
          placeholder={t.namePlaceholder}
          maxLength={100}
          hint={t.nameHint}
          error={fieldError}
          value={form.full_name}
          onChange={(event) => set({ full_name: event.target.value })}
        />
      )}
      {step === 1 && (
        <DateFields
          label={t.birth}
          hint={t.birthHint(MINIMUM_AGE)}
          error={fieldError}
          onChange={(date_of_birth) => set({ date_of_birth })}
        />
      )}
      {step === 2 && (
        <>
          <ChoiceGroup
            name="status"
            label={t.status}
            options={t.statuses}
            value={form.status}
            onChange={(status) => set({ status })}
          />
          <ChoiceGroup
            name="job_field"
            label={t.field}
            hint={t.fieldHint}
            options={t.jobFields}
            value={form.job_field}
            onChange={(job_field) => set({ job_field })}
          />
        </>
      )}
      {step === 3 && (
        <>
          <ChoiceGroup
            name="preferred_language"
            label={t.language}
            hint={t.languageHint}
            options={LANGUAGES}
            value={form.preferred_language}
            onChange={chooseLanguage}
          />
          <div className="flex flex-col gap-2">
            <h2 className="text-h3">{t.privacy}</h2>
            <ConsentRow
              title={t.analysis}
              description={t.analysisText}
              checked={form.consents.analysis}
              onChange={consent("analysis")}
            />
            <ConsentRow
              title={t.training}
              description={t.trainingText}
              checked={form.consents.model_training}
              onChange={consent("model_training")}
            />
            <ConsentRow
              title={t.hr}
              description={t.hrText}
              checked={form.consents.hr_rater_sharing}
              onChange={consent("hr_rater_sharing")}
            />
          </div>
        </>
      )}

      {error && step >= 2 && (
        <p role="alert" className="text-body-sm text-ink-danger">
          {error}
        </p>
      )}
      <div className="flex items-center gap-4">
        <button type="submit" disabled={busy} className={buttonVariants()}>
          <Image src="/icons/arrow-right.svg" alt="" width={20} height={20} />
          {step < t.steps.length - 1 ? t.next : busy ? t.creating : t.create}
        </button>
        <button type="button" disabled={busy} onClick={back} className={buttonVariants({ variant: "link", size: "text" })}>
          {t.back}
        </button>
      </div>
    </form>
  );
}
