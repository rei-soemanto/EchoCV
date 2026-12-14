
export type OptionalConsents = { model_training: boolean; hr_rater_sharing: boolean };

import { defineCopy, type Locale } from "@/lib/i18n/locale";
import { clearLocalVideos } from "@/lib/practice/local-video";

const COPY = defineCopy({
  id: {
    offline: "Periksa koneksi internet, lalu coba lagi.",
    expired: "Sesi masuk Anda berakhir. Masuk lagi untuk melanjutkan.",
    consentFailed: "Persetujuan belum tersimpan. Coba lagi sebentar lagi.",
    expiredDelete: "Sesi masuk Anda berakhir. Masuk lagi, lalu ulangi.",
    deleteFailed: "Akun belum bisa dihapus, dan tidak ada data yang hilang. Coba lagi sebentar lagi.",
  },
  en: {
    offline: "Check your internet connection, then try again.",
    expired: "Your sign-in has expired. Sign in again to continue.",
    consentFailed: "Your consent was not saved. Try again in a moment.",
    expiredDelete: "Your sign-in has expired. Sign in again, then repeat this.",
    deleteFailed: "Your account could not be deleted, and no data was lost. Try again in a moment.",
  },
});

export async function changeConsent(
  changes: Partial<OptionalConsents>,
  fetcher: typeof fetch = fetch,
  locale: Locale = "id",
): Promise<{ ok: true; consents: OptionalConsents; removed: number } | { ok: false; message: string }> {
  const t = COPY[locale];
  const res = await fetcher("/api/consents", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(changes),
  }).catch(() => null);
  if (!res) return { ok: false, message: t.offline };
  if (res.status === 401) return { ok: false, message: t.expired };
  const body = (await res.json().catch(() => null)) as {
    consents?: OptionalConsents;
    removed_recordings?: number;
  } | null;
  if (!res.ok || !body?.consents) return { ok: false, message: t.consentFailed };
  return {
    ok: true,
    consents: {
      model_training: Boolean(body.consents.model_training),
      hr_rater_sharing: Boolean(body.consents.hr_rater_sharing),
    },
    removed: body.removed_recordings ?? 0,
  };
}

export async function deleteAccount(
  fetcher: typeof fetch = fetch,
  locale: Locale = "id",
  clearVideos: () => Promise<void> = clearLocalVideos,
): Promise<string | null> {
  const t = COPY[locale];
  const res = await fetcher("/api/account", {
    method: "DELETE",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ confirm: "DELETE" }),
  }).catch(() => null);
  if (!res) return t.offline;
  if (res.ok) {
    await clearVideos();
    return null;
  }
  if (res.status === 401) return t.expiredDelete;
  return t.deleteFailed;
}
