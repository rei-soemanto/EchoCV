import { timingSafeEqual } from "node:crypto";
import {
  expiredUploads,
  readRetentionSetting,
  removeStoredFiles,
  type MediaConsent,
  type RetentionLimits,
  type StoredUpload,
} from "@/lib/db/retention";
import { createAdminClient } from "@/lib/supabase/admin";

const BATCH = 500;

function authorised(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

async function findExpired(admin: ReturnType<typeof createAdminClient>, limits: RetentionLimits, now: Date) {
  const newestCutoff = new Date(
    now.getTime() - Math.min(limits.leftoverHours, limits.answerMediaDays * 24) * 3_600_000,
  ).toISOString();
  const expired: StoredUpload[] = [];
  let checked = 0;
  for (let from = 0; expired.length < BATCH; from += BATCH) {
    const { data, error } = await admin
      .from("uploads")
      .select("id, user_id, kind, bucket, storage_path, status, created_at, deleted_at")
      .is("deleted_at", null)
      .lt("created_at", newestCutoff)
      .order("created_at")
      .order("id")
      .range(from, from + BATCH - 1);
    if (error) return null;
    const uploads = (data ?? []) as StoredUpload[];
    checked += uploads.length;

    const userIds = [...new Set(uploads.map((upload) => upload.user_id))];
    const { data: consents, error: consentError } = userIds.length
      ? await admin.from("consents").select("user_id, model_training, hr_rater_sharing").in("user_id", userIds)
      : { data: [], error: null };
    if (consentError) return null;
    const consentByUser = new Map(
      ((consents ?? []) as (MediaConsent & { user_id: string })[]).map((consent) => [consent.user_id, consent]),
    );

    expired.push(...expiredUploads(uploads, consentByUser, now, limits));
    if (uploads.length < BATCH) break;
  }
  return { expired: expired.slice(0, BATCH), checked, more: expired.length >= BATCH };
}

async function run(request: Request) {
  if (!authorised(request)) return Response.json({ error: "Not allowed." }, { status: 401 });
  const admin = createAdminClient();

  const leftoverHours = await readRetentionSetting(admin, "leftover_media_hours");
  const answerMediaDays = await readRetentionSetting(admin, "answer_media_days");
  if (leftoverHours === null || answerMediaDays === null) {
    return Response.json({ error: "The retention setting is not set up." }, { status: 500 });
  }

  const now = new Date();
  const found = await findExpired(admin, { leftoverHours, answerMediaDays }, now);
  if (!found) return Response.json({ error: "Could not read the uploads." }, { status: 500 });
  const { expired, checked, more } = found;

  if (expired.length && !(await removeStoredFiles(admin, expired))) {
    return Response.json({ error: "Could not delete the expired files." }, { status: 500 });
  }
  if (expired.length) {
    await admin
      .from("uploads")
      .update({ status: "deleted", deleted_at: now.toISOString() })
      .in(
        "id",
        expired.map((upload) => upload.id),
      );
  }

  return Response.json({ deleted: expired.length, checked, more });
}

export const GET = run;
export const POST = run;
