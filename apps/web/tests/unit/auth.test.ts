import { describe, expect, it, vi } from "vitest";

import { afterSignIn, birthDateError, newPasswordError, saveProfile, signIn, signOut, verifyCode, type ProfileForm } from "@/lib/auth";
import { safeNextPath } from "@/lib/supabase/proxy";

function fakeFetch(reply: Response | Error) {
  const fn = vi.fn(async () => {
    if (reply instanceof Error) throw reply;
    return reply;
  });
  return { fetch: fn as unknown as typeof fetch, body: () => JSON.parse(String((fn.mock.calls as unknown as [string, RequestInit][])[0][1].body)) };
}
const reply = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });

const credentials = { email: "a@b.co", password: "correct horse", mode: "password" as const };

describe("signIn", () => {
  it("comes back through sign-up, which keeps the page the user wanted", async () => {
    const f = fakeFetch(reply(200, { sent: true }));
    expect(await signIn(credentials, "/practice?x=1", true, f.fetch)).toMatchObject({ ok: true });
    expect(f.body()).toEqual({ ...credentials, remember: true, locale: "id", next: "/sign-up?next=%2Fpractice%3Fx%3D1" });
    expect(safeNextPath(afterSignIn("/practice"))).toBe("/sign-up?next=%2Fpractice");
  });

  it("hands back the Google address", async () => {
    const f = fakeFetch(reply(200, { url: "https://accounts.example/x" }));
    expect(await signIn({ provider: "google" }, "/dashboard", false, f.fetch)).toMatchObject({ ok: true, url: "https://accounts.example/x" });
  });

  it.each([
    [400, "bad_email", "alamat email"],
    [401, "wrong_credentials", "Kata sandi salah"],
    [404, "not_registered", "belum terdaftar"],
    [409, "already_registered", "sudah terdaftar"],
    [409, "no_password", "belum punya kata sandi"],
    [400, "weak_password", "belum cukup kuat"],
    [429, "too_many", "Terlalu banyak"],
    [502, "send_failed", "belum bisa dikirim"],
    [503, "email_not_set_up", "belum disiapkan"],
    [500, "unknown", "belum berhasil"],
  ])("explains %i %s in Indonesian", async (status, code, text) => {
    const result = await signIn(credentials, "/dashboard", false, fakeFetch(reply(status, { code })).fetch);
    expect(result).toMatchObject({ ok: false, message: expect.stringContaining(text) });
  });

  it("explains a dropped connection", async () => {
    expect(await signIn(credentials, "/", false, fakeFetch(new TypeError("offline")).fetch)).toMatchObject({ ok: false });
  });
});

describe("newPasswordError", () => {
  it("accepts a new password typed the same twice", () => {
    expect(newPasswordError("k9#Vm2$xLq7!", "k9#Vm2$xLq7!")).toBeNull();
  });

  it.each([
    ["short", "short", "belum cukup kuat"],
    ["correct horse", "correct horse", "belum cukup kuat"],
    ["x".repeat(129), "x".repeat(129), "10 sampai 128"],
    ["k9#Vm2$xLq7!", "k9#Vm2$xLq7", "belum sama"],
  ])("explains why %s cannot be saved", (password, again, text) => {
    expect(newPasswordError(password, again)).toContain(text);
  });

  it("explains in English", () => {
    expect(newPasswordError("k9#Vm2$xLq7!", "other", "en")).toBe("The two passwords do not match.");
  });
});

describe("signIn to change a password", () => {
  it("asks for a code to set the new password and comes back to the settings page", async () => {
    const f = fakeFetch(reply(200, { sent: true }));
    expect(await signIn({ email: "a@b.co", password: "k9#Vm2$xLq7!", mode: "reset" }, "/privacy?password=changed", false, f.fetch, "en")).toMatchObject({ ok: true });
    expect(f.body()).toMatchObject({
      email: "a@b.co",
      password: "k9#Vm2$xLq7!",
      mode: "reset",
      remember: false,
      locale: "en",
      next: "/sign-up?next=%2Fprivacy%3Fpassword%3Dchanged",
    });
  });
});

describe("verifyCode", () => {
  it("returns where to go after the right code", async () => {
    expect(await verifyCode("123456", fakeFetch(reply(200, { next: "/dashboard" })).fetch)).toMatchObject({ ok: true, next: "/dashboard" });
  });

  it("asks to start again only when the code no longer works", async () => {
    expect(await verifyCode("123456", fakeFetch(reply(410, { code: "code_expired" })).fetch)).toMatchObject({ ok: false, restart: true });
    expect(await verifyCode("123456", fakeFetch(reply(401, { code: "wrong_code" })).fetch)).not.toHaveProperty("restart");
  });
});

describe("birthDateError", () => {
  const today = new Date("2026-11-24T10:00:00Z");
  it("accepts an 18th birthday today and refuses the day after", () => {
    expect(birthDateError("2008-11-24", today)).toBeNull();
    expect(birthDateError("2008-11-25", today)).toContain("18 tahun");
  });
  it.each(["", "2027-01-01", "2001-02-31"])("refuses %j", (value) => {
    expect(birthDateError(value, today)).toBe("Isi tanggal lahir yang benar.");
  });
});

describe("saveProfile", () => {
  const form: ProfileForm = {
    full_name: "A",
    date_of_birth: "2000-01-01",
    status: "student",
    job_field: "IT",
    preferred_language: "id",
    consents: { analysis: true, model_training: false, hr_rater_sharing: false },
  };
  it.each([201, 409])("is done on %i", async (status) => {
    expect(await saveProfile(form, fakeFetch(reply(status)).fetch)).toBeNull();
  });
  it.each([
    [403, { code: "under_age" }, "18 tahun"],
    [403, { code: "consent_required" }, "Izin analisis"],
    [401, {}, "Masuk lagi"],
    [400, { code: "invalid" }, "belum benar"],
    [500, {}, "belum bisa dibuat"],
  ])("explains %i %j", async (status, body, text) => {
    expect(await saveProfile(form, fakeFetch(reply(status, body)).fetch)).toContain(text);
  });
});

describe("signOut", () => {
  it("deletes the videos kept in this browser once the user is signed out", async () => {
    const clear = vi.fn(async () => undefined);
    expect(await signOut(fakeFetch(new Response(null, { status: 500 })).fetch, clear)).toBe(false);
    expect(await signOut(fakeFetch(new TypeError("offline")).fetch, clear)).toBe(false);
    expect(clear).not.toHaveBeenCalled();
    expect(await signOut(fakeFetch(new Response(null, { status: 204 })).fetch, clear)).toBe(true);
    expect(clear).toHaveBeenCalledTimes(1);
  });
});
