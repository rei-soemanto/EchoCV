import Link from "next/link";

import { Wordmark } from "@/components/brand-mark";
import { LocaleToggle } from "@/components/locale-toggle";
import { ThemeToggle } from "@/components/theme-toggle";

export function TopBar({ note, language }: { note: string; language?: "profile" | "browser" }) {
  return (
    <header className="flex items-center justify-between gap-6 border-b border-border-default px-4 py-4 md:px-12 md:py-6">
      <Link href="/dashboard" aria-label="EchoCV">
        <Wordmark />
      </Link>
      <div className="flex min-w-0 items-center gap-4 md:gap-6">
        <p className="text-body-sm min-w-0 truncate text-right text-ink-secondary">{note}</p>
        <ThemeToggle />
        {language && <LocaleToggle saveToProfile={language === "profile"} />}
      </div>
    </header>
  );
}
