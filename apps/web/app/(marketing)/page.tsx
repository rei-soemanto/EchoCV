import Image from "next/image";
import Link from "next/link";

import { LocaleToggle } from "@/components/locale-toggle";
import { PlanCards } from "@/components/plan-cards";
import { FeedbackMarker, PaceMeter, TimecodeTape } from "@/components/report-parts";
import { buttonVariants } from "@/components/ui/button";
import { getLocale } from "@/lib/i18n/server";
import { METHOD_COPY } from "@/lib/method-copy";
import { institutionNote, localizePlans, PLANS } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";

const COPY = {
  id: {
    steps: [
      {
        n: "01",
        title: "Rekam jawaban",
        body: "Pilih peran dan bahasa, lalu jawab tiga pertanyaan lewat webcam. Atau unggah rekaman yang sudah Anda punya.",
      },
      {
        n: "02",
        title: "Baca laporan",
        body: "Lihat di detik ke berapa Anda terburu-buru, memakai kata pengisi atau mengalihkan pandangan, lengkap dengan satu saran.",
      },
      {
        n: "03",
        title: "Ulangi dan bandingkan",
        body: "Jawab pertanyaan yang sama sekali lagi, lalu lihat apa yang berubah antara percobaan pertama dan kedua.",
      },
    ],
    sections: "Bagian halaman",
    how: "Cara kerja",
    plans: "Paket",
    campus: "Untuk kampus",
    home: "Ke beranda",
    signIn: "Masuk",
    start: "Mulai latihan",
    headline: "Latihan wawancara kerja dengan umpan balik yang tenang.",
    lead: "Rekam satu jawaban. EchoCV menunjukkan di detik ke berapa Anda terburu-buru, memakai kata pengisi atau mengalihkan pandangan, lalu menyarankan satu hal untuk dicoba.",
    startFree: "Mulai latihan gratis",
    sample: "Lihat contoh laporan",
    liveNote: "Mode Live: video Anda dianalisis di perangkat dan tidak dikirim ke server.",
    sampleCaption: "Contoh laporan: Frontend Developer, pertanyaan 1",
    markers: [
      { time: "0:42 sampai 0:58", title: "6 kata pengisi", tip: "Coba jeda sebentar sebelum kalimat berikutnya." },
      { time: "1:10 sampai 1:25", title: "Pandangan sering keluar layar", tip: "Tatap kamera saat menyebut pencapaian utama." },
    ],
    plansLead: "Mulai gratis. Beli paket hanya saat Anda memang punya wawancara dalam waktu dekat.",
    contact: "Hubungi kami",
    disclaimer:
      "Skor adalah latihan berbasis AI, bukan prediksi hasil wawancara kerja. EchoCV tidak menilai penampilan, pakaian atau atribut yang dilindungi.",
    footer: "Tautan kaki",
    privacy: "Privasi dan data",
    terms: "Syarat penggunaan",
  },
  en: {
    steps: [
      {
        n: "01",
        title: "Record an answer",
        body: "Choose a role and a language, then answer three questions on your webcam. Or upload a recording you already have.",
      },
      {
        n: "02",
        title: "Read the report",
        body: "See the exact second you rushed, used a filler word or looked away, each with one suggestion.",
      },
      {
        n: "03",
        title: "Try again and compare",
        body: "Answer the same question once more, then see what changed between your first and second attempt.",
      },
    ],
    sections: "Page sections",
    how: "How it works",
    plans: "Plans",
    campus: "For campuses",
    home: "Go to home",
    signIn: "Sign in",
    start: "Start practising",
    headline: "Job interview practice with calm, practical feedback.",
    lead: "Record one answer. EchoCV shows the exact second you rushed, used a filler word or looked away, then suggests one thing to try.",
    startFree: "Start practising for free",
    sample: "See a sample report",
    liveNote: "Live mode: your video is analysed on your device and never sent to the server.",
    sampleCaption: "Sample report: Frontend Developer, question 1",
    markers: [
      { time: "0:42 to 0:58", title: "6 filler words", tip: "Try a short pause before the next sentence." },
      { time: "1:10 to 1:25", title: "Eyes often off the screen", tip: "Look at the camera when you mention your main achievement." },
    ],
    plansLead: "Start for free. Buy a plan only when you really have an interview coming up.",
    contact: "Contact us",
    disclaimer:
      "Scores are AI practice feedback, not a prediction of a job interview result. EchoCV never scores appearance, clothing or protected attributes.",
    footer: "Footer links",
    privacy: "Privacy and data",
    terms: "Terms of use",
  },
};

const section = "border-t border-border-default px-4 py-16 md:px-12 md:py-20";

export default async function Home() {
  const { data } = await (await createClient()).auth.getClaims();
  const signedIn = Boolean(data?.claims);
  const locale = await getLocale();
  const t = COPY[locale];
  const method = METHOD_COPY[locale];
  return (
    <div className="flex flex-1 flex-col">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-border-default px-4 py-4 md:px-12 md:py-6">
        <Link href="/" className="text-h2">
          EchoCV
        </Link>
        <nav aria-label={t.sections} className="text-body-sm hidden gap-10 text-ink-secondary md:flex">
          <a href="#cara-kerja" className="hover:text-ink-primary">{t.how}</a>
          <a href="#paket" className="hover:text-ink-primary">{t.plans}</a>
          <a href="#kampus" className="hover:text-ink-primary">{t.campus}</a>
        </nav>
        <div className="flex flex-wrap items-center gap-4">
          <LocaleToggle saveToProfile={signedIn} />
          <Link href={signedIn ? "/dashboard" : "/sign-in"} className={buttonVariants({ variant: "link", size: "text" })}>
            {signedIn ? t.home : t.signIn}
          </Link>
          <Link href="/practice" className={buttonVariants()}>
            {t.start}
          </Link>
        </div>
      </header>

      <main>
        <section className="flex flex-col gap-16 px-4 pt-14 pb-16 md:px-12 md:pt-20 lg:flex-row lg:gap-20">
          <div className="flex flex-col gap-6 lg:w-[600px] lg:shrink-0">
            <h1 className="text-display text-[40px] leading-[44px] md:text-[56px] md:leading-[60px]">{t.headline}</h1>
            <p className="text-body-lg text-ink-secondary">{t.lead}</p>
            <div className="flex flex-wrap items-center gap-4">
              <Link href="/practice" className={buttonVariants()}>
                <Image src="/icons/arrow-right.svg" alt="" width={20} height={20} />
                {t.startFree}
              </Link>
              <a href="#contoh-laporan" className={buttonVariants({ variant: "outline" })}>
                {t.sample}
              </a>
            </div>
            <p className="text-body-sm flex items-center gap-2 text-ink-secondary">
              <Image src="/icons/lock.svg" alt="" width={16} height={16} />
              {t.liveNote}
            </p>
          </div>

          <figure
            id="contoh-laporan"
            className="flex min-w-0 flex-1 flex-col gap-6 border-t border-ink-primary pt-6"
          >
            <figcaption className="text-body-sm text-ink-secondary">{t.sampleCaption}</figcaption>
            <PaceMeter wpm={142} min={90} max={200} targetLow={110} targetHigh={160} locale={locale} />
            <TimecodeTape
              issues={[0.18, 0.31, 0.62, 0.86]}
              playhead={0.42}
              scale={["0:00", "0:30", "1:00", "1:30", "2:00"]}
            />
            <div>
              {t.markers.map((marker) => (
                <FeedbackMarker key={marker.time} time={marker.time} title={marker.title} tip={marker.tip} />
              ))}
            </div>
          </figure>
        </section>

        <section id="manfaat" className={`${section} flex flex-col gap-10`}>
          <div className="flex flex-col gap-2">
            <h2 className="text-h2">{method.getTitle}</h2>
            <p className="text-body text-ink-secondary">{method.style}</p>
          </div>
          <ul className="grid gap-12 md:grid-cols-2 xl:grid-cols-4">
            {method.get.map(([title, body]) => (
              <li key={title} className="flex flex-col gap-3 border-t border-ink-primary pt-4">
                <h3 className="text-h3">{title}</h3>
                <p className="text-body text-ink-secondary">{body}</p>
              </li>
            ))}
          </ul>
          <p className="text-body-sm text-ink-secondary">{method.star}</p>
        </section>

        <section id="cara-kerja" className={`${section} flex flex-col gap-10`}>
          <h2 className="text-h2">{t.how}</h2>
          <ol className="grid gap-12 md:grid-cols-3">
            {t.steps.map((s) => (
              <li key={s.n} className="flex flex-col gap-3 border-t border-ink-primary pt-4">
                <span className="font-display text-[40px] leading-[44px] font-medium">{s.n}</span>
                <h3 className="text-h3">{s.title}</h3>
                <p className="text-body text-ink-secondary">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="paket" className={`${section} flex flex-col gap-10`}>
          <div className="flex flex-col gap-2">
            <h2 className="text-h2">{t.plans}</h2>
            <p className="text-body text-ink-secondary">{t.plansLead}</p>
          </div>
          <PlanCards
            plans={localizePlans(PLANS, locale)}
            action={(plan) => (
              <Link
                href="/plans"
                className={buttonVariants({ variant: plan.featured ? "default" : "outline", className: "w-full" })}
              >
                {plan.cta}
              </Link>
            )}
          />
          <p id="kampus" className="text-body-sm flex flex-wrap items-center gap-2 text-ink-secondary">
            {institutionNote(locale)}
            <span className={buttonVariants({ variant: "link", size: "text" })}>{t.contact}</span>
          </p>
        </section>
      </main>

      <footer className="flex flex-col justify-between gap-6 border-t border-border-default px-4 py-8 md:flex-row md:px-12">
        <div className="flex max-w-[640px] flex-col gap-2">
          <p className="text-h2">EchoCV</p>
          <p className="text-body-sm text-ink-secondary">{t.disclaimer}</p>
        </div>
        <nav aria-label={t.footer} className="text-body-sm flex flex-wrap gap-8 text-ink-secondary">
          <Link href="/privacy" className="hover:text-ink-primary">{t.privacy}</Link>
          <span>{t.terms}</span>
          <span>{t.contact}</span>
        </nav>
      </footer>
    </div>
  );
}
