import Link from "next/link";

import { LocaleToggle } from "@/components/locale-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { Wordmark } from "@/components/brand-mark";
import { DocIcon, EyeIcon, FlagIcon, MicIcon } from "@/components/landing/icons";
import { AnnotatedAnswer } from "@/components/landing/annotated-answer";
import { HeroTape } from "@/components/landing/hero-tape";
import { InterviewSimulator } from "@/components/landing/interview-simulator";
import { SampleReport } from "@/components/landing/sample-report";
import { LandingMotion } from "@/components/landing/landing-motion";
import { ArrowSticker, Bubble, CamSticker, CheckBadge, CvSticker, MicSticker, Smiley, Sparkle, Squiggle, StarBurst, Thumb, Trophy } from "@/components/landing/stickers";
import { PlanCards } from "@/components/plan-cards";
import { buttonVariants } from "@/components/ui/button";
import { getLocale } from "@/lib/i18n/server";
import { METHOD_COPY } from "@/lib/method-copy";
import { institutionNote, localizePlans, PLANS } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";

const BENEFIT_ICONS = [EyeIcon, MicIcon, DocIcon, FlagIcon];
const BENEFIT_COLORS = ["bg-pop-sky", "bg-pop-pink", "bg-pop-yellow", "bg-pop-mint"];
const STEP_COLORS = ["bg-pop-yellow", "bg-pop-pink", "bg-pop-sky"];
const ROLE_CHIPS = [
  ["Frontend Developer", "bg-pop-yellow"],
  ["Data Analyst", "bg-pop-sky"],
  ["UI/UX Designer", "bg-pop-pink"],
  ["Backend Engineer", "bg-pop-mint"],
  ["QA Engineer", "bg-pop-lilac"],
  ["Product Manager", "bg-pop-coral"],
  ["Fresh Graduate", "bg-pop-yellow"],
  ["DevOps Engineer", "bg-pop-sky"],
  ["Mobile Developer", "bg-pop-pink"],
  ["Business Analyst", "bg-pop-mint"],
] as const;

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
    kicker: "Pelatih wawancara untuk pencari kerja",
    headline: ["Jawab.", "Lihat.", "Jawab lebih baik."],
    lead: "Rekam satu jawaban. EchoCV menandai detik saat Anda terburu-buru, memakai kata pengisi, atau menoleh, lalu memberi satu saran.",
    reportLead: "Rekam satu jawaban. EchoCV menunjukkan di detik ke berapa Anda terburu-buru, memakai kata pengisi atau mengalihkan pandangan, lalu menyarankan satu hal untuk dicoba.",
    tapeCaption: "Contoh rekaman dua menit, ditandai otomatis",
    pins: ["Kata pengisi", "Terlalu cepat", "Mata keluar layar", "Jeda panjang"],
    annotated: {
      title: "Jawaban Anda, ditandai detik demi detik.",
      lead: "Empat hal yang EchoCV tandai pada satu jawaban. Setiap tanda datang dengan satu saran.",
      before: "Jadi, ",
      filler1: "eee",
      between: ", saya lulusan Teknik Informatika, dan ",
      filler2: "anu",
      afterFiller: ", ",
      pause: "jeda 3 detik",
      action: "saya memimpin tim tiga orang",
      middle: " untuk membangun aplikasi kasir yang ",
      result: "dipakai dua puluh toko",
      end: ".",
      notes: [
        "Dua kata pengisi dalam satu kalimat. Tarik napas, lalu mulai.",
        "Jeda tiga detik terasa panjang. Tutup kalimat sebelum berhenti.",
        "Bagian tindakan jelas dan memakai kata kerja. Pertahankan.",
        "Hasil berupa angka. Tatap kamera saat menyebutnya.",
      ] as [string, string, string, string],
    },
    startFree: "Mulai latihan gratis",
    sample: "Lihat contoh laporan",
    rolesLabel: "Pilih peran, lalu mulai latihan",
    liveNote: "Mode Live: video Anda dianalisis di perangkat dan tidak dikirim ke server.",
    heroLabel: "Ilustrasi CV dan laporan hasil latihan wawancara",
    facts: [
      { value: 3, label: "pertanyaan per sesi" },
      { value: 2, label: "bahasa: Indonesia dan Inggris" },
      { value: 7, label: "hari rekaman disimpan, lalu dihapus" },
    ],
    simulatorTitle: "Rasakan ruang wawancaranya",
    simulatorLead: "Pertanyaan muncul satu per satu, dan petunjuk langsung membantu Anda memperbaiki diri saat menjawab.",
    simulator: {
      interviewer: "Pewawancara EchoCV",
      you: "Giliran Anda menjawab",
      live: "Merekam",
      questions: [
        "Ceritakan tentang diri Anda dalam satu menit.",
        "Ceritakan proyek tersulit yang pernah Anda selesaikan.",
        "Mengapa Anda tertarik pada posisi ini?",
        "Bagaimana Anda menghadapi perbedaan pendapat dalam tim?",
      ],
      chips: { eye: "Kontak mata", pace: "Kata per menit", fillers: "Kata pengisi" },
      coach: ["Jeda sebentar, lalu lanjutkan.", "Tatap kamera saat menyebut hasil."],
    },
    sampleCaption: "Contoh laporan: Frontend Developer, pertanyaan 1",
    sampleStamp: "Contoh",
    markers: [
      { title: "6 kata pengisi", tip: "Coba jeda sebentar sebelum kalimat berikutnya." },
      { title: "Terlalu cepat", tip: "Tarik napas di akhir kalimat agar kecepatan kembali ke 110 sampai 160 kata per menit." },
      { title: "Pandangan keluar layar", tip: "Tatap kamera saat menyebut pencapaian utama." },
      { title: "Jeda 3 detik", tip: "Tutup kalimat sebelum berhenti, lalu lanjut ke poin berikutnya." },
    ],
    sampleUi: { play: "Putar", pause: "Jeda", hint: "Ketuk tanda pada garis waktu atau geser untuk melihat saran.", scrub: "Geser garis waktu rekaman", at: "pada" },
    plansLead: "Mulai gratis. Beli paket hanya saat Anda memang punya wawancara dalam waktu dekat.",
    ctaTitle: "Wawancara berikutnya bisa terasa lebih tenang.",
    ctaBody: "Satu jawaban, satu laporan, satu hal untuk dicoba. Mulai sekarang.",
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
    kicker: "The interview coach for job seekers",
    headline: ["Answer.", "Review.", "Answer better."],
    lead: "Record one answer. EchoCV marks the exact second you rushed, said um or looked away, then gives one tip.",
    reportLead: "Record one answer. EchoCV shows the exact second you rushed, used a filler word or looked away, then suggests one thing to try.",
    tapeCaption: "A two minute sample recording, marked automatically",
    pins: ["Filler words", "Too fast", "Eyes off screen", "Long pause"],
    annotated: {
      title: "Your answer, marked second by second.",
      lead: "Four things EchoCV marks on a single answer. Each mark comes with one tip.",
      before: "So, ",
      filler1: "um",
      between: ", I graduated in Computer Science, and ",
      filler2: "you know",
      afterFiller: ", ",
      pause: "3 second pause",
      action: "I led a team of three",
      middle: " to build a point-of-sale app that ",
      result: "twenty stores now use",
      end: ".",
      notes: [
        "Two filler words in one sentence. Breathe, then start.",
        "A three second pause feels long. Finish the sentence before you stop.",
        "The action is clear and uses a strong verb. Keep it.",
        "The result has a number. Look at the camera when you say it.",
      ] as [string, string, string, string],
    },
    startFree: "Start practising for free",
    sample: "See a sample report",
    rolesLabel: "Pick a role and start practising",
    liveNote: "Live mode: your video is analysed on your device and never sent to the server.",
    heroLabel: "Illustration of a CV and the report from an interview practice session",
    facts: [
      { value: 3, label: "questions per session" },
      { value: 2, label: "languages: Indonesian and English" },
      { value: 7, label: "days recordings are kept, then deleted" },
    ],
    simulatorTitle: "Feel the interview room",
    simulatorLead: "Questions arrive one at a time, and live hints help you adjust while you answer.",
    simulator: {
      interviewer: "EchoCV interviewer",
      you: "Your turn to answer",
      live: "Recording",
      questions: [
        "Tell me about yourself in one minute.",
        "Describe the hardest project you have finished.",
        "Why are you interested in this role?",
        "How do you handle disagreement in a team?",
      ],
      chips: { eye: "Eye contact", pace: "Words per minute", fillers: "Filler words" },
      coach: ["Pause briefly, then continue.", "Look at the camera when you name the result."],
    },
    sampleCaption: "Sample report: Frontend Developer, question 1",
    sampleStamp: "Sample",
    markers: [
      { title: "6 filler words", tip: "Try a short pause before the next sentence." },
      { title: "Too fast", tip: "Breathe at the end of a sentence to bring your pace back to 110 to 160 words per minute." },
      { title: "Eyes off screen", tip: "Look at the camera when you mention your main achievement." },
      { title: "3 second pause", tip: "Finish the sentence before you stop, then move to the next point." },
    ],
    sampleUi: { play: "Play", pause: "Pause", hint: "Tap a mark on the timeline or drag the playhead to see its tip.", scrub: "Scrub the recording timeline", at: "at" },
    plansLead: "Start for free. Buy a plan only when you really have an interview coming up.",
    ctaTitle: "Your next interview can feel calmer.",
    ctaBody: "One answer, one report, one thing to try. Start now.",
    contact: "Contact us",
    disclaimer:
      "Scores are AI practice feedback, not a prediction of a job interview result. EchoCV never scores appearance, clothing or protected attributes.",
    footer: "Footer links",
    privacy: "Privacy and data",
    terms: "Terms of use",
  },
};

const section = "px-4 py-16 md:px-12 md:py-24";

export default async function Home() {
  const { data } = await (await createClient()).auth.getClaims();
  const signedIn = Boolean(data?.claims);
  const locale = await getLocale();
  const t = COPY[locale];
  const method = METHOD_COPY[locale];
  return (
    <LandingMotion>
      <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-border-default bg-surface-page/85 px-4 py-3 backdrop-blur-md md:px-12">
        <Link href="/" aria-label="EchoCV">
          <Wordmark />
        </Link>
        <nav aria-label={t.sections} className="text-body-sm hidden gap-8 text-ink-secondary md:flex">
          <a href="#cara-kerja" className="hover:text-ink-primary">{t.how}</a>
          <a href="#paket" className="hover:text-ink-primary">{t.plans}</a>
          <a href="#kampus" className="hover:text-ink-primary">{t.campus}</a>
        </nav>
        <div className="flex flex-wrap items-center gap-3 md:gap-4">
          <ThemeToggle />
          <LocaleToggle saveToProfile={signedIn} />
          <Link href={signedIn ? "/dashboard" : "/sign-in"} className={buttonVariants({ variant: "outline" })}>
            {signedIn ? t.home : t.signIn}
          </Link>
          <Link href="/practice" className={buttonVariants()}>
            {t.start}
          </Link>
        </div>
      </header>

      <main>
        <section className="band band-mint dots flex flex-col gap-10 px-4 pt-10 pb-12 md:px-12 md:pt-16">
          <StarBurst className="float right-[6%] top-10 hidden size-32 [--r:12deg] lg:block xl:size-40" />
          <Sparkle className="float float-b top-[46%] right-[3%] hidden size-16 [--r:0deg] lg:block" fill="var(--surface-card)" />
          <Smiley className="float float-b right-[22%] top-[34%] hidden size-20 [--r:-10deg] xl:block" fill="var(--pop-pink)" />
          <Bubble className="float top-[58%] right-[8%] hidden size-28 [--r:6deg] xl:block" />
          <CvSticker className="float float-b top-[16%] right-[24%] hidden size-24 [--r:-8deg] xl:block" />
          <Squiggle className="spin-slow bottom-[34%] left-[46%] hidden size-24 xl:block" />
          <p data-hero-fade className="kicker relative border-2 border-ink-primary shadow-[3px_3px_0_0_var(--shadow-hard)]">
            <DocIcon className="size-4" />
            {t.kicker}
          </p>
          <h1 className="display-hero relative font-display font-medium">
            {t.headline.map((line, i) => (
              <span key={line} className="block overflow-hidden pb-[0.08em]">
                <span data-hero-line className="block">
                  {i === t.headline.length - 1 ? <span data-marker className="mk mk-marker">{line}</span> : line}
                </span>
              </span>
            ))}
          </h1>
          <div className="relative grid items-end gap-8 lg:grid-cols-[minmax(0,560px)_1fr]">
            <p data-hero-fade className="text-body-lg font-medium text-ink-primary">{t.lead}</p>
            <div data-hero-fade className="flex flex-wrap items-center gap-4 lg:justify-end">
              <Link href="/practice" className={buttonVariants({ className: "min-h-12 px-6 text-base" })}>
                {t.startFree}
                <span aria-hidden="true">→</span>
              </Link>
              <a href="#contoh-laporan" className={buttonVariants({ variant: "outline", className: "min-h-12 px-6 text-base" })}>
                {t.sample}
              </a>
            </div>
          </div>
          <div data-tape className="relative">
            <HeroTape
              pins={[0.18, 0.31, 0.62, 0.86].map((at, i) => ({ at, label: t.pins[i] }))}
              totalSeconds={120}
              caption={t.tapeCaption}
            />
          </div>
        </section>

        <section aria-label={t.rolesLabel} className="flex flex-col gap-4 border-b-2 border-ink-primary bg-surface-card px-4 py-6 md:flex-row md:items-center md:px-12">
          <p className="text-label shrink-0 text-ink-secondary">{t.rolesLabel}</p>
          <ul className="flex flex-wrap gap-3">
            {ROLE_CHIPS.map(([role, color]) => (
              <li key={role}>
                <Link href={`/practice?role=${encodeURIComponent(role)}`} className={`pop-chip ${color}`}>
                  {role}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="band band-forest dots flex flex-col gap-10 px-4 py-14 md:px-12 md:py-20">
          <Trophy className="float float-b top-6 right-[5%] hidden size-24 [--r:8deg] md:block" />
          <CheckBadge className="float bottom-6 right-[18%] hidden size-16 [--r:-6deg] md:block" />
          <dl data-stagger className="grid gap-6 sm:grid-cols-3">
            {t.facts.map((fact) => (
              <div key={fact.label} className="pop-card relative flex items-baseline gap-4 bg-surface-card p-5">
                <dt className="sr-only">{fact.label}</dt>
                <dd className="font-display text-[64px] leading-[64px] text-ink-primary" data-count={fact.value}>{fact.value}</dd>
                <dd className="text-body-sm max-w-[180px] text-ink-secondary">{fact.label}</dd>
              </div>
            ))}
          </dl>
          <p className="text-body-sm relative flex items-center gap-2 font-medium text-ink-on-accent">
            <span className="grid size-6 place-items-center rounded-full border-2 border-ink-primary bg-surface-card text-ink-primary" aria-hidden="true">✓</span>
            {t.liveNote}
          </p>
        </section>

        <AnnotatedAnswer copy={t.annotated} />

        <section id="simulasi" className={`${section} band band-sky dots flex flex-col gap-10`}>
          <MicSticker className="float top-8 right-[6%] hidden size-24 [--r:10deg] md:block" />
          <CamSticker className="float float-b bottom-10 left-[3%] hidden size-24 [--r:-8deg] xl:block" />
          <Sparkle className="float right-[22%] bottom-12 hidden size-14 [--r:0deg] md:block" fill="var(--surface-card)" />
          <div data-reveal className="relative flex max-w-[640px] flex-col gap-2">
            <h2 className="text-h1">{t.simulatorTitle}</h2>
            <p className="text-body font-medium text-ink-primary">{t.simulatorLead}</p>
          </div>
          <div data-reveal>
            <InterviewSimulator copy={t.simulator} />
          </div>
        </section>

        <section className={`${section} band band-yellow dots grid items-start gap-12 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]`}>
          <ArrowSticker className="float float-b bottom-8 left-[30%] hidden size-20 [--r:-12deg] lg:block" />
          <Thumb className="float top-8 right-[4%] hidden size-20 [--r:8deg] lg:block" />
          <div data-reveal className="flex flex-col gap-4">
            <span className="stamp w-fit bg-surface-card text-ink-primary">{t.sampleStamp}</span>
            <h2 className="text-h1">{t.sample}</h2>
            <p className="text-body font-medium text-ink-primary">{t.reportLead}</p>
          </div>
          <figure id="contoh-laporan" data-reveal className="sheet sheet-fold flex min-w-0 flex-col gap-6 p-5 md:p-8">
            <figcaption className="text-body-sm text-ink-secondary">{t.sampleCaption}</figcaption>
            <SampleReport
              copy={t.sampleUi}
              issues={[0.18, 0.31, 0.62, 0.86].map((at, i) => ({ at, ...t.markers[i] }))}
              totalSeconds={120}
              wpm={142}
              locale={locale}
            />
          </figure>
        </section>

        <section id="manfaat" className={`${section} grid items-start gap-12 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]`}>
          <div data-reveal className="flex flex-col gap-3 lg:sticky lg:top-28">
            <h2 className="text-h1">{method.getTitle}</h2>
            <p className="text-body text-ink-secondary">{method.style}</p>
            <p className="text-body-sm text-ink-secondary">{method.star}</p>
          </div>
          <ul data-stagger className="flex flex-col">
            {method.get.map(([title, body], i) => {
              const Icon = BENEFIT_ICONS[i % BENEFIT_ICONS.length];
              return (
                <li key={title} className="flex items-start gap-5 border-t-2 border-ink-primary py-7 last:border-b-2">
                  <span className={`grid size-14 shrink-0 place-items-center rounded-xl border-2 border-ink-primary text-ink-primary shadow-[3px_3px_0_0_var(--shadow-hard)] ${BENEFIT_COLORS[i % BENEFIT_COLORS.length]}`}>
                    <Icon className="size-6" />
                  </span>
                  <div className="flex flex-col gap-1">
                    <h3 className="text-h3">{title}</h3>
                    <p className="text-body text-ink-secondary">{body}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section id="cara-kerja" className={`${section} flex flex-col gap-10`}>
          <h2 data-reveal className="text-h1">{t.how}</h2>
          <ol className="flex flex-col gap-6">
            {t.steps.map((step, i) => (
              <li
                key={step.n}
                data-stack-card
                style={{ top: `${96 + i * 20}px` }}
                className={`pop-card sticky grid gap-4 p-6 md:grid-cols-[160px_1fr] md:p-10 ${STEP_COLORS[i % STEP_COLORS.length]}`}
              >
                <span className="font-display text-[72px] leading-[72px] text-ink-primary md:text-[112px] md:leading-[112px]">{step.n}</span>
                <div className="flex flex-col justify-center gap-2">
                  <h3 className="font-display text-[28px] leading-8 md:text-[36px] md:leading-10">{step.title}</h3>
                  <p className="text-body-lg max-w-[560px] font-medium text-ink-primary">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section id="paket" className={`${section} band band-lilac dots flex flex-col gap-10`}>
          <Smiley className="float top-8 right-[5%] hidden size-20 [--r:-8deg] md:block" />
          <StarBurst className="float float-b right-[14%] bottom-10 hidden size-20 [--r:10deg] md:block" fill="var(--pop-yellow)" />
          <div data-reveal className="relative flex flex-col gap-2">
            <h2 className="text-h1">{t.plans}</h2>
            <p className="text-body font-medium text-ink-primary">{t.plansLead}</p>
          </div>
          <div data-reveal>
            <PlanCards
              plans={localizePlans(PLANS, locale)}
              action={(plan) => (
                <Link
                  href="/plans"
                  className={buttonVariants({ variant: plan.featured ? "default" : "outline", className: "h-auto min-h-11 w-full py-2 text-center whitespace-normal" })}
                >
                  {plan.cta}
                </Link>
              )}
            />
          </div>
          <p id="kampus" className="text-body-sm relative flex flex-wrap items-center gap-2 font-medium text-ink-primary">
            {institutionNote(locale)}
            <span className={buttonVariants({ variant: "link", size: "text" })}>{t.contact}</span>
          </p>
        </section>

        <section className="px-4 py-16 md:px-12 md:py-24">
          <div data-reveal className="pop-card relative overflow-hidden bg-surface-accent px-6 py-14 text-ink-on-accent md:px-16">
            <StarBurst className="float right-[26%] bottom-8 hidden size-24 [--r:10deg] md:block" fill="var(--pop-yellow)" />
            <Sparkle className="float float-b top-10 right-[40%] hidden size-12 [--r:0deg] md:block" fill="var(--pop-pink)" />
            <div data-parallax="-30" className="sticky-note absolute top-8 right-6 hidden w-44 rotate-6 p-4 font-display text-lg leading-6 md:block" aria-hidden="true">
              {t.simulator.coach[0]}
            </div>
            <div className="relative flex max-w-[860px] flex-col gap-6">
              <h2 className="font-display text-[44px] leading-[48px] font-medium md:text-[84px] md:leading-[84px]">{t.ctaTitle}</h2>
              <p className="text-body-lg opacity-85">{t.ctaBody}</p>
              <Link
                href="/practice"
                className={buttonVariants({
                  variant: "secondary",
                  className: "min-h-12 w-fit bg-pop-yellow px-6 text-base text-ink-primary hover:bg-pop-yellow",
                })}
              >
                {t.startFree}
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="flex flex-col justify-between gap-6 border-t border-border-default px-4 py-8 md:flex-row md:px-12">
        <div className="flex max-w-[640px] flex-col gap-3">
          <Wordmark />
          <p className="text-body-sm text-ink-secondary">{t.disclaimer}</p>
        </div>
        <nav aria-label={t.footer} className="text-body-sm flex flex-wrap gap-8 text-ink-secondary">
          <Link href="/privacy" className="hover:text-ink-primary">{t.privacy}</Link>
          <span>{t.terms}</span>
          <span>{t.contact}</span>
        </nav>
      </footer>
    </LandingMotion>
  );
}
