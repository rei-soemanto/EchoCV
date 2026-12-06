import Link from "next/link";
import { redirect } from "next/navigation";

import { Bubble, Sparkle, StarBurst } from "@/components/landing/stickers";
import { Wordmark } from "@/components/brand-mark";
import { LocaleToggle } from "@/components/locale-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { afterSignIn } from "@/lib/auth";
import { getLocale } from "@/lib/i18n/server";
import { safeNextPath } from "@/lib/supabase/proxy";
import { createClient } from "@/lib/supabase/server";

import { SignInForm } from "./sign-in-form";

const COPY = {
  id: {
    title: "Masuk atau daftar",
    tagline: "Latihan wawancara kerja dengan umpan balik yang tenang.",
    note: "Tarik napas, lalu jawab.",
    stamp: "Siap latihan",
  },
  en: {
    title: "Sign in or sign up",
    tagline: "Job interview practice with calm, practical feedback.",
    note: "Breathe in, then answer.",
    stamp: "Ready to practise",
  },
};

export async function generateMetadata() {
  return { title: `${COPY[await getLocale()].title} · EchoCV` };
}

const TICKS = Array.from({ length: 17 }, (_, i) => i);

export default async function SignInPage(props: PageProps<"/sign-in">) {
  const params = await props.searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : null);
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims) redirect(afterSignIn(next));
  const t = COPY[await getLocale()];

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <div className="band-forest dots relative flex flex-col justify-between gap-8 overflow-hidden border-r-2 border-ink-primary px-4 py-8 text-ink-inverse md:px-12 lg:w-[560px] lg:shrink-0 lg:p-16">
        <Link href="/" aria-label="EchoCV" className="w-fit text-ink-inverse">
          <Wordmark className="lg:text-[34px] lg:leading-10" markClassName="lg:size-10" />
        </Link>
        <div className="hidden flex-col gap-8 lg:flex">
          <div className="relative h-[260px]" aria-hidden="true">
            <StarBurst className="float right-0 -top-6 size-24 [--r:10deg]" />
            <Sparkle className="float float-b bottom-0 left-4 size-14 [--r:0deg]" />
            <Bubble className="float float-b right-32 bottom-2 size-20 [--r:-6deg]" />
            <div className="sheet sheet-fold absolute top-2 left-0 w-[250px] -rotate-[4deg] bg-surface-card p-5 text-ink-primary">
              <span className="mb-3 block h-3 w-2/3 rounded-sm bg-ink-primary" />
              <span className="mb-4 block h-0.5 w-full bg-ink-accent" />
              <div className="flex flex-col gap-2">
                {["100%", "86%", "94%", "60%"].map((width) => (
                  <span key={width} className="h-2 rounded-full bg-border-default" style={{ width }} />
                ))}
              </div>
            </div>
            <div className="sticky-note absolute top-12 right-2 w-[200px] rotate-[5deg] p-4 font-display text-xl leading-6">
              {t.note}
            </div>
            <span className="stamp absolute right-10 bottom-0 bg-pop-yellow text-ink-primary">{t.stamp}</span>
          </div>
          <p className="text-h2">{t.tagline}</p>
          <div className="relative h-10 w-full bg-surface-sunken" aria-hidden="true">
            {TICKS.map((i) => (
              <span
                key={i}
                className={`absolute bottom-0 w-px bg-ink-primary opacity-50 ${i % 2 ? "h-10" : "h-8"}`}
                style={{ left: (i + 1) * 24 }}
              />
            ))}
            <span className="absolute -top-2 left-[168px] h-14 w-0.5 bg-warning-fill" />
          </div>
        </div>
      </div>
      <main className="relative flex flex-1 justify-center overflow-x-clip px-4 pt-20 pb-12 lg:items-center">
        <div className="absolute top-4 right-4 flex items-center gap-2 md:right-12">
          <ThemeToggle />
          <LocaleToggle />
        </div>
        <SignInForm next={next} failed={params.auth_error !== undefined} />
      </main>
    </div>
  );
}
