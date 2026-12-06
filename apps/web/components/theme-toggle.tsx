"use client";

import { Moon, Sun } from "lucide-react";

import { useCopy } from "@/lib/i18n/client";
import { defineCopy } from "@/lib/i18n/locale";
import { useTheme } from "@/lib/use-theme";

const COPY = defineCopy({
  id: { toDark: "Pakai tampilan gelap", toLight: "Pakai tampilan terang" },
  en: { toDark: "Use the dark theme", toLight: "Use the light theme" },
});

export function ThemeToggle({ inverse = false, className = "" }: { inverse?: boolean; className?: string }) {
  const t = useCopy(COPY);
  const { theme, choose } = useTheme();
  const dark = theme === "dark";
  const label = dark ? t.toLight : t.toDark;

  return (
    <button
      type="button"
      onClick={() => choose(dark ? "light" : "dark")}
      aria-label={label}
      title={label}
      className={`grid size-11 shrink-0 place-items-center rounded-md transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none ${
        inverse ? "opacity-80 hover:bg-ink-inverse/10 hover:opacity-100" : "text-ink-secondary hover:bg-surface-subtle hover:text-ink-primary"
      } ${className}`}
    >
      {theme === null ? (
        <span aria-hidden="true" className="size-5" />
      ) : dark ? (
        <Sun aria-hidden="true" className="size-5" />
      ) : (
        <Moon aria-hidden="true" className="size-5" />
      )}
    </button>
  );
}
