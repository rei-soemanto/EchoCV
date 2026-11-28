"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";

import { DEFAULT_LOCALE, LOCALE_COOKIE, type Locale } from "@/lib/i18n/locale";

type LocaleState = { locale: Locale; setLocale: (locale: Locale) => void };

const LocaleContext = createContext<LocaleState>({ locale: DEFAULT_LOCALE, setLocale: () => {} });

export function rememberLocale(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
  document.documentElement.lang = locale;
}

export function LocaleProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const [chosen, setChosen] = useState<{ from: Locale; to: Locale } | null>(null);
  const current = chosen && chosen.from === locale ? chosen.to : locale;
  const setLocale = useCallback(
    (next: Locale) => {
      rememberLocale(next);
      setChosen({ from: locale, to: next });
    },
    [locale],
  );
  const value = useMemo(() => ({ locale: current, setLocale }), [current, setLocale]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext).locale;
}

export function useSetLocale(): (locale: Locale) => void {
  return useContext(LocaleContext).setLocale;
}

export function useCopy<T>(copy: { id: T; en: T }): T {
  return copy[useLocale()];
}
