"use client";

import Image from "next/image";
import { useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { ConsentRow } from "@/components/ui/consent-row";
import { TextField } from "@/components/ui/text-field";
import { useLocale } from "@/lib/i18n/client";
import { defineCopy } from "@/lib/i18n/locale";
import { changeConsent, deleteAccount, type OptionalConsents } from "@/lib/privacy";

const CONFIRM_WORDS = ["HAPUS", "DELETE"];

const COPY = defineCopy({
  id: {
    confirmWord: "HAPUS",
    saved: "Tersimpan.",
    savedRemoved: (n: number) => `Tersimpan. ${n} rekaman audio yang disimpan sudah dihapus.`,
    typeToContinue: (word: string) => `Ketik ${word} untuk melanjutkan.`,
    consents: "Persetujuan",
    analysis: "Analisis jawaban latihan (wajib)",
    analysisText:
      "Diperlukan agar sistem dapat menilai jawaban dan menyusun laporan latihan. Mode Live: video Anda dianalisis di perangkat dan tidak dikirim ke server. Rekamannya hanya disimpan di browser Anda selama 7 hari.",
    always: "Wajib · Selalu aktif",
    training: "Pelatihan model (opsional)",
    trainingText: "Audio jawaban Anda boleh disimpan untuk melatih model EchoCV. Jika dimatikan, audio yang disimpan lebih dari 7 hari dihapus.",
    hr: "Penilaian oleh praktisi HR (opsional)",
    hrText: "Audio jawaban Anda boleh disimpan dan dinilai praktisi HR untuk menguji skor EchoCV.",
    download: "Unduh data saya",
    downloadText:
      "Unduh salinan data akun, persetujuan, riwayat sesi latihan, transkrip dan skor Anda sebagai PDF yang mudah dibaca. Untuk memindahkan data ke layanan lain (portabilitas data sesuai UU PDP No. 27/2022), unduh juga versi JSON lengkap. Berkas rekaman tidak disertakan.",
    downloadPdf: "Unduh salinan data (PDF)",
    downloadJson: "Unduh JSON lengkap",
    deleteTitle: "Hapus akun",
    cannotUndo: "Tindakan ini tidak dapat dibatalkan.",
    deleteText: "Akun, riwayat sesi, rekaman dan laporan Anda akan dihapus permanen.",
    deleteMine: "Hapus akun saya",
    typeToConfirm: (word: string) => `Ketik ${word} untuk memastikan`,
    deleting: "Menghapus…",
    deleteForever: "Hapus permanen",
    cancel: "Batal",
  },
  en: {
    confirmWord: "DELETE",
    saved: "Saved.",
    savedRemoved: (n: number) => `Saved. ${n} stored audio recording${n === 1 ? " was" : "s were"} deleted.`,
    typeToContinue: (word: string) => `Type ${word} to continue.`,
    consents: "Consents",
    analysis: "Analysis of your practice answers (required)",
    analysisText:
      "Needed to score your answers and build your practice reports. Live mode: your video is analysed on your device and never sent to the server. The recording is kept only in your browser for 7 days.",
    always: "Required · Always on",
    training: "Model training (optional)",
    trainingText: "Your answer audio may be kept to train EchoCV's models. If you turn this off, stored audio older than 7 days is deleted.",
    hr: "Rating by HR practitioners (optional)",
    hrText: "Your answer audio may be kept and rated by HR practitioners to test EchoCV's scores.",
    download: "Download my data",
    downloadText:
      "Download a copy of your account, consents, practice history, transcripts and scores as an easy-to-read PDF. To move your data to another service (data portability under UU PDP No. 27/2022), also download the full JSON. Recordings are not included.",
    downloadPdf: "Download my data (PDF)",
    downloadJson: "Download the full JSON",
    deleteTitle: "Delete account",
    cannotUndo: "This cannot be undone.",
    deleteText: "Your account, session history, recordings and reports will be permanently deleted.",
    deleteMine: "Delete my account",
    typeToConfirm: (word: string) => `Type ${word} to confirm`,
    deleting: "Deleting…",
    deleteForever: "Delete permanently",
    cancel: "Cancel",
  },
});

export function PrivacySettings({ initial }: { initial: OptionalConsents }) {
  const locale = useLocale();
  const t = COPY[locale];
  const [consents, setConsents] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [consentNote, setConsentNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [deleting, setDeleting] = useState<"closed" | "open" | "busy">("closed");
  const [typed, setTyped] = useState("");
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function toggle(key: keyof OptionalConsents, value: boolean) {
    setSaving(true);
    setConsentNote(null);
    const result = await changeConsent({ [key]: value }, fetch, locale);
    setSaving(false);
    if (!result.ok) return setConsentNote({ ok: false, text: result.message });
    setConsents(result.consents);
    setConsentNote({ ok: true, text: result.removed > 0 ? t.savedRemoved(result.removed) : t.saved });
  }

  async function remove(event: React.FormEvent) {
    event.preventDefault();
    if (!CONFIRM_WORDS.includes(typed.trim().toUpperCase())) return setDeleteError(t.typeToContinue(t.confirmWord));
    setDeleting("busy");
    setDeleteError(null);
    const failure = await deleteAccount(fetch, locale);
    if (failure) {
      setDeleting("open");
      return setDeleteError(failure);
    }
    window.location.replace("/?account_deleted=1");
  }

  return (
    <>
      <section className="flex flex-col gap-2 border-t border-border-default pt-6">
        <h2 className="text-h2">{t.consents}</h2>
        <div className="flex w-full items-center justify-between gap-6 border-t border-border-default py-5">
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-label">{t.analysis}</span>
            <span className="text-body-sm text-ink-secondary">{t.analysisText}</span>
          </span>
          <span className="shrink-0 rounded-full bg-success-bg px-2.5 py-1 text-caption font-semibold text-ink-success">
            {t.always}
          </span>
        </div>
        <fieldset disabled={saving} className="contents">
          <ConsentRow
            title={t.training}
            description={t.trainingText}
            checked={consents.model_training}
            onChange={(value) => toggle("model_training", value)}
          />
          <ConsentRow
            title={t.hr}
            description={t.hrText}
            checked={consents.hr_rater_sharing}
            onChange={(value) => toggle("hr_rater_sharing", value)}
          />
        </fieldset>
        {consentNote && (
          <p
            role={consentNote.ok ? "status" : "alert"}
            className={`text-body-sm ${consentNote.ok ? "text-ink-success" : "text-ink-danger"}`}
          >
            {consentNote.text}
          </p>
        )}
      </section>

      <section className="flex flex-col gap-3 border-t border-border-default pt-6">
        <h2 className="text-h2">{t.download}</h2>
        <p className="text-body text-ink-secondary">{t.downloadText}</p>
        <div className="flex flex-wrap items-center gap-4">
          <a href="/api/account/export" download className={buttonVariants({ variant: "outline", className: "w-fit" })}>
            <Image src="/icons/arrow-right-dark.svg" alt="" width={20} height={20} />
            {t.downloadPdf}
          </a>
          <a href="/api/account/export?format=json" download className={buttonVariants({ variant: "link", size: "text" })}>
            {t.downloadJson}
          </a>
        </div>
      </section>

      <section className="flex flex-col gap-3 border-t border-border-default pt-6">
        <h2 className="text-h2">{t.deleteTitle}</h2>
        <div className="flex items-start gap-3 bg-danger-bg px-3 py-4">
          <Image src="/icons/badge-danger.svg" alt="" width={20} height={20} className="mt-0.5 shrink-0" />
          <p className="text-[15px] leading-[23px]">
            <strong className="font-semibold">{t.cannotUndo}</strong>
            <br />
            {t.deleteText}
          </p>
        </div>
        {deleting === "closed" ? (
          <button
            type="button"
            onClick={() => setDeleting("open")}
            className={buttonVariants({ variant: "outline", className: "w-fit" })}
          >
            {t.deleteMine}
          </button>
        ) : (
          <form onSubmit={remove} className="flex flex-col gap-4">
            <TextField
              label={t.typeToConfirm(t.confirmWord)}
              autoComplete="off"
              value={typed}
              error={deleteError}
              onChange={(event) => setTyped(event.target.value)}
            />
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="submit"
                disabled={deleting === "busy"}
                className={buttonVariants({ variant: "destructive" })}
              >
                {deleting === "busy" ? t.deleting : t.deleteForever}
              </button>
              <button
                type="button"
                disabled={deleting === "busy"}
                onClick={() => {
                  setDeleting("closed");
                  setTyped("");
                  setDeleteError(null);
                }}
                className={buttonVariants({ variant: "link", size: "text" })}
              >
                {t.cancel}
              </button>
            </div>
          </form>
        )}
      </section>
    </>
  );
}
