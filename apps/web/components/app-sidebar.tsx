"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { cn } from "cn";

import { Wordmark } from "@/components/brand-mark";
import { LocaleToggle } from "@/components/locale-toggle";
import { ThemeToggle } from "@/components/theme-toggle";
import { signOut } from "@/lib/auth";
import { useCopy } from "@/lib/i18n/client";
import { defineCopy } from "@/lib/i18n/locale";

const NAV_GROUPS = [
  {
    label: "groupPractice",
    items: [
      { href: "/dashboard", key: "home", icon: "nav-home" },
      { href: "/history", key: "history", icon: "nav-clock" },
      { href: "/progress", key: "progress", icon: "nav-chart" },
    ],
  },
  {
    label: "groupAccount",
    items: [
      { href: "/plans", key: "plans", icon: "nav-card" },
      { href: "/privacy", key: "privacy", icon: "nav-shield" },
    ],
  },
] as const;

const COPY = defineCopy({
  id: {
    nav: {
      home: "Beranda",
      history: "Riwayat sesi",
      progress: "Kemajuan",
      plans: "Paket",
      privacy: "Pengaturan dan privasi",
    },
    navLabel: "Navigasi utama",
    newPractice: "Latihan baru",
    groupPractice: "Latihan",
    groupAccount: "Akun",
    signOut: "Keluar",
    signOutFailed: "Belum bisa keluar. Coba lagi.",
  },
  en: {
    nav: {
      home: "Home",
      history: "Session history",
      progress: "Progress",
      plans: "Plans",
      privacy: "Settings and privacy",
    },
    navLabel: "Main navigation",
    newPractice: "New practice",
    groupPractice: "Practice",
    groupAccount: "Account",
    signOut: "Sign out",
    signOutFailed: "Could not sign out. Try again.",
  },
});

export function AppSidebar({ fullName, email }: { fullName: string; email: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [signOutFailed, setSignOutFailed] = useState(false);
  const t = useCopy(COPY);

  async function leave() {
    if (!(await signOut())) {
      setSignOutFailed(true);
      return;
    }
    router.replace("/");
    router.refresh();
  }

  const practiceActive = pathname === "/practice" || pathname.startsWith("/practice/");
  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return (
    <aside className="flex shrink-0 flex-col gap-4 bg-surface-sidebar px-4 pt-5 pb-3 text-ink-inverse md:sticky md:top-0 md:h-screen md:w-64 md:gap-6 md:pt-7 md:pb-6">
      <Link href="/" aria-label="EchoCV" className="w-fit text-ink-inverse">
        <Wordmark />
      </Link>
      <nav aria-label={t.navLabel} className="flex flex-col gap-4 md:gap-5">
      <Link
        href="/practice"
        aria-current={practiceActive ? "page" : undefined}
        className="flex min-h-12 items-center justify-center gap-2 rounded-lg border-2 border-ink-primary bg-pop-coral px-4 font-semibold text-ink-primary shadow-[3px_3px_0_0_var(--shadow-hard)] transition-transform hover:-translate-x-px hover:-translate-y-px active:translate-x-px active:translate-y-px active:shadow-[1px_1px_0_0_var(--shadow-hard)]"
      >
        <span aria-hidden="true" className="text-xl leading-none">+</span>
        {t.newPractice}
      </Link>
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="flex flex-col gap-1">
            <p className="text-caption hidden px-3 font-mono tracking-[0.14em] uppercase opacity-60 md:block">{t[group.label]}</p>
            <ul className="-mx-4 flex gap-1 overflow-x-auto px-4 md:mx-0 md:flex-col md:px-0">
              {group.items.map(({ href, key, icon }) => {
                const active = pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <li key={href} className="shrink-0">
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "nav-link flex min-h-11 items-center gap-3 rounded-md px-3 whitespace-nowrap",
                        active
                          ? "text-label bg-pop-mint text-ink-primary shadow-[3px_3px_0_0_var(--shadow-hard)] border-2 border-ink-primary"
                          : "text-body-sm opacity-80 hover:bg-ink-inverse/6 hover:opacity-100",
                      )}
                    >
                      <Image src={`/icons/${icon}.svg`} alt="" width={22} height={22} />
                      {t.nav[key]}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="flex items-center justify-between gap-4 border-t border-ink-inverse/25 pt-3 md:mt-auto md:flex-col md:items-stretch md:gap-3 md:pt-4">
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-pop-yellow font-display text-lg text-ink-primary border-2 border-ink-primary">
            {initials}
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="text-label truncate" title={fullName}>{fullName}</p>
            <p className="text-caption truncate opacity-80" title={email}>{email}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3 md:justify-between">
          <button
            type="button"
            onClick={leave}
            className="text-body-sm min-h-10 rounded-md border border-ink-inverse/40 px-4 transition-colors hover:bg-ink-inverse/10"
          >
            {t.signOut}
          </button>
          <ThemeToggle inverse />
          <LocaleToggle saveToProfile inverse />
        </div>
        {signOutFailed && (
          <p role="alert" className="text-caption">
            {t.signOutFailed}
          </p>
        )}
      </div>
    </aside>
  );
}
