import { cookies } from "next/headers";

import { storedPasswordHash } from "@/lib/db/sign-in";
import { signInSetup } from "@/lib/db/sign-in-request";
import { getLocale } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { REMEMBER_COOKIE } from "@/lib/supabase/session-cookie";

import { LanguageSetting } from "./language-setting";
import { PasswordSetting } from "./password-setting";
import { ThemeSetting } from "./theme-setting";
import { PrivacySettings } from "./privacy-settings";

const COPY = {
  id: {
    title: "Pengaturan dan privasi",
    lead: "Atur bahasa EchoCV dan data latihan Anda. Perubahan di sini berlaku untuk sesi berikutnya.",
    guarantee: "Jaminan Privasi EchoCV",
    items: [
      [
        "Kepatuhan UU PDP No. 27/2022",
        "Anda memiliki hak penuh atas portabilitas data dan penghapusan permanen akun Anda kapan saja.",
      ],
      [
        "Video Tetap di Perangkat",
        "Pada mode Live, video webcam dianalisis langsung di browser. Rekamannya disimpan hanya di browser ini selama 7 hari agar bisa Anda putar di laporan, lalu dihapus saat Anda membuka EchoCV lagi, atau langsung saat Anda keluar dari akun. Nol byte rekaman video dikirim ke server.",
      ],
      [
        "Rekaman Dihapus Otomatis",
        "Audio jawaban dan video unggahan disimpan 7 hari agar bisa Anda putar ulang di laporan, lalu dihapus permanen secara otomatis.",
      ],
      [
        "Penilaian Tanpa Bias Fisik",
        "Pakaian, penampilan, suku, ras, dan atribut fisik lainnya tidak pernah dinilai dalam skor latihan.",
      ],
    ],
  },
  en: {
    title: "Settings and privacy",
    lead: "Choose EchoCV's language and control your practice data. Changes here apply from your next session.",
    guarantee: "EchoCV privacy promise",
    items: [
      [
        "Follows Indonesia's Personal Data Protection Law (UU PDP No. 27/2022)",
        "You can take your data with you and permanently delete your account at any time.",
      ],
      [
        "Video stays on your device",
        "In Live mode, your webcam video is analysed in the browser. The recording is kept only in this browser for 7 days so you can play it in your report, then deleted the next time you open EchoCV, or at once when you sign out. Not a single byte of video is sent to the server.",
      ],
      [
        "Recordings deleted automatically",
        "Answer audio and uploaded videos are kept for 7 days so you can play them back in your report, then permanently deleted.",
      ],
      [
        "No scoring of appearance",
        "Clothing, appearance, ethnicity, race and other physical attributes are never part of your practice score.",
      ],
    ],
  },
};

export async function generateMetadata() {
  return { title: `${COPY[await getLocale()].title} · EchoCV` };
}

async function passwordEmail(email: string | undefined): Promise<string | null> {
  const admin = signInSetup();
  const address = email?.trim().toLowerCase();
  if (!admin || !address) return null;
  const stored = await storedPasswordHash(admin, address).catch(() => undefined);
  return stored ? address : null;
}

export default async function PrivacyPage({ searchParams }: { searchParams: Promise<{ password?: string | string[] }> }) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const [email, jar, params] = await Promise.all([passwordEmail(auth.user?.email), cookies(), searchParams]);
  const { data: consents, error } = await supabase
    .from("consents")
    .select("model_training, hr_rater_sharing")
    .eq("user_id", auth.user?.id ?? "")
    .maybeSingle();
  if (error) throw new Error("Could not load the consents.");
  const t = COPY[await getLocale()];

  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_340px]">
      <div className="flex flex-col gap-10">
        <header className="flex flex-col gap-2">
          <h1 className="text-h1">{t.title}</h1>
          <p className="text-body text-ink-secondary">{t.lead}</p>
        </header>
        <LanguageSetting />
        <ThemeSetting />
        {email && (
          <PasswordSetting
            email={email}
            remember={jar.get(REMEMBER_COOKIE)?.value === "1"}
            changed={params.password === "changed"}
          />
        )}
        <PrivacySettings
          initial={{ model_training: Boolean(consents?.model_training), hr_rater_sharing: Boolean(consents?.hr_rater_sharing) }}
        />
      </div>

      <aside className="flex flex-col gap-5 self-start rounded-xl border border-border-default bg-surface-card p-6">
        <h2 className="text-h3 font-semibold text-ink-primary">{t.guarantee}</h2>
        <ul className="flex flex-col gap-4 text-body-sm text-ink-secondary">
          {t.items.map(([title, text], i) => (
            <li
              key={title}
              className={`flex flex-col gap-1 ${i < t.items.length - 1 ? "border-b border-border-default pb-3" : ""}`}
            >
              <span className="font-medium text-ink-primary">{title}</span>
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
