import type { SupabaseClient } from "@supabase/supabase-js";

export type StoredUpload = {
  id: string;
  user_id: string;
  kind: "audio" | "video";
  bucket: string;
  storage_path: string;
  status: string;
  created_at: string;
  deleted_at: string | null;
};

export type MediaConsent = { model_training: boolean; hr_rater_sharing: boolean };

type SettingKey = "leftover_media_hours" | "answer_media_days";

type StorageClient = {
  storage: { from: (bucket: string) => { remove: (paths: string[]) => PromiseLike<{ error: unknown }> } };
};

export function keepsMedia(consent: MediaConsent | null | undefined): boolean {
  return Boolean(consent?.model_training || consent?.hr_rater_sharing);
}

export function isKeptAudio(upload: StoredUpload, consent: MediaConsent | null | undefined): boolean {
  return upload.kind === "audio" && upload.status === "processed" && keepsMedia(consent);
}

export type RetentionLimits = { leftoverHours: number; answerMediaDays: number };

export function mediaExpiresAt(createdAt: string, days: number): Date {
  return new Date(new Date(createdAt).getTime() + days * 86_400_000);
}

export function expiredUploads(
  uploads: StoredUpload[],
  consentByUser: Map<string, MediaConsent>,
  now: Date,
  { leftoverHours, answerMediaDays }: RetentionLimits,
): StoredUpload[] {
  return uploads.filter((upload) => {
    const days = upload.status === "processed" ? answerMediaDays : leftoverHours / 24;
    return (
      upload.deleted_at === null &&
      mediaExpiresAt(upload.created_at, days) <= now &&
      !isKeptAudio(upload, consentByUser.get(upload.user_id))
    );
  });
}

export async function readRetentionSetting(client: Pick<SupabaseClient, "from">, key: SettingKey): Promise<number | null> {
  const { data } = await client.from("retention_settings").select("value").eq("key", key).maybeSingle();
  const value = Number(data?.value);
  return Number.isFinite(value) && value > 0 ? value : null;
}

export async function removeStoredFiles(client: StorageClient, uploads: Pick<StoredUpload, "bucket" | "storage_path">[]) {
  const byBucket = new Map<string, string[]>();
  for (const upload of uploads) byBucket.set(upload.bucket, [...(byBucket.get(upload.bucket) ?? []), upload.storage_path]);
  for (const [bucket, paths] of byBucket) {
    const { error } = await client.storage.from(bucket).remove(paths);
    if (error) return false;
  }
  return true;
}
