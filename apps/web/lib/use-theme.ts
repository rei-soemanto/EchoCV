"use client";

import { useCallback, useSyncExternalStore } from "react";

import { readThemeCookie, resolveTheme, themeCookie, type Theme, type ThemeChoice } from "@/lib/theme";

const listeners = new Set<() => void>();
const DARK_QUERY = "(prefers-color-scheme: dark)";

function prefersDark(): boolean {
  return window.matchMedia(DARK_QUERY).matches;
}

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark");
  root.style.colorScheme = theme;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const query = window.matchMedia(DARK_QUERY);
  query.addEventListener("change", listener);
  return () => {
    listeners.delete(listener);
    query.removeEventListener("change", listener);
  };
}

function choiceSnapshot(): ThemeChoice {
  return readThemeCookie(document.cookie);
}

function themeSnapshot(): Theme {
  return resolveTheme(choiceSnapshot(), prefersDark());
}

export function setThemeChoice(choice: ThemeChoice) {
  document.cookie = themeCookie(choice);
  applyTheme(resolveTheme(choice, prefersDark()));
  listeners.forEach((listener) => listener());
}

export function useTheme() {
  const choice = useSyncExternalStore(subscribe, choiceSnapshot, () => "system" as ThemeChoice);
  const theme = useSyncExternalStore(subscribe, themeSnapshot, () => null);
  const choose = useCallback((next: ThemeChoice) => setThemeChoice(next), []);
  return { choice, theme, choose };
}
