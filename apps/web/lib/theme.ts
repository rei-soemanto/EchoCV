export const THEME_COOKIE = "theme";
export const THEME_CHOICES = ["system", "light", "dark"] as const;
export const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export type ThemeChoice = (typeof THEME_CHOICES)[number];
export type Theme = "light" | "dark";

export function parseThemeChoice(value: string | null | undefined): ThemeChoice {
  return THEME_CHOICES.find((choice) => choice === value) ?? "system";
}

export function readThemeCookie(cookieHeader: string): ThemeChoice {
  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${THEME_COOKIE}=([^;]*)`));
  return parseThemeChoice(match ? decodeURIComponent(match[1]) : null);
}

export function resolveTheme(choice: ThemeChoice, prefersDark: boolean): Theme {
  if (choice === "system") return prefersDark ? "dark" : "light";
  return choice;
}

export function themeCookie(choice: ThemeChoice): string {
  return choice === "system"
    ? `${THEME_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`
    : `${THEME_COOKIE}=${choice}; Path=/; Max-Age=${THEME_COOKIE_MAX_AGE}; SameSite=Lax`;
}

export const THEME_SCRIPT = `(function(){var d=document.documentElement,q=window.matchMedia("(prefers-color-scheme: dark)");function c(){var m=document.cookie.match(/(?:^|;\\s*)${THEME_COOKIE}=([^;]*)/);var v=m?decodeURIComponent(m[1]):"";return v==="light"||v==="dark"?v:"system"}function a(){var v=c(),k=v==="dark"||(v==="system"&&q.matches);d.classList.toggle("dark",k);d.style.colorScheme=k?"dark":"light"}try{a();q.addEventListener("change",a)}catch(e){}})()`;
