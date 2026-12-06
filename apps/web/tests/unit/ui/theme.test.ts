import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { parseThemeChoice, readThemeCookie, resolveTheme, THEME_SCRIPT, themeCookie } from "@/lib/theme";

function runThemeScript(cookie: string, prefersDark: boolean) {
  const classes = new Set<string>();
  const root = {
    classList: { toggle: (name: string, on: boolean) => (on ? classes.add(name) : classes.delete(name)) },
    style: { colorScheme: "" },
  };
  const document = { documentElement: root, cookie };
  const window = {
    matchMedia: () => ({ matches: prefersDark, addEventListener: () => undefined }),
  };
  new Function("document", "window", THEME_SCRIPT)(document, window);
  return { dark: classes.has("dark"), colorScheme: root.style.colorScheme };
}

function block(css: string, header: RegExp): string {
  const start = css.search(header);
  expect(start).toBeGreaterThanOrEqual(0);
  return css.slice(start, css.indexOf("}", start));
}

function colourTokens(css: string): string[] {
  return [...css.matchAll(/--((?:ink|surface|border|status)-[a-z-]+):\s*#/g)].map((m) => m[1]);
}

describe("theme choice", () => {
  it("accepts only system, light and dark", () => {
    expect(parseThemeChoice("dark")).toBe("dark");
    expect(parseThemeChoice("light")).toBe("light");
    expect(parseThemeChoice("night")).toBe("system");
    expect(parseThemeChoice(undefined)).toBe("system");
  });

  it("reads the theme cookie among other cookies", () => {
    expect(readThemeCookie("locale=en; theme=dark; other=1")).toBe("dark");
    expect(readThemeCookie("theme=light")).toBe("light");
    expect(readThemeCookie("mytheme=dark")).toBe("system");
    expect(readThemeCookie("")).toBe("system");
  });

  it("follows the device only when the choice is system", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("stores light and dark for a year and clears the cookie for system", () => {
    expect(themeCookie("dark")).toContain("theme=dark;");
    expect(themeCookie("dark")).toContain("Max-Age=31536000");
    expect(themeCookie("system")).toContain("Max-Age=0");
  });
});

describe("theme script", () => {
  it("applies the saved choice before the page is painted", () => {
    expect(runThemeScript("theme=dark", false)).toEqual({ dark: true, colorScheme: "dark" });
    expect(runThemeScript("theme=light", true)).toEqual({ dark: false, colorScheme: "light" });
  });

  it("follows the device when nothing is saved", () => {
    expect(runThemeScript("", true)).toEqual({ dark: true, colorScheme: "dark" });
    expect(runThemeScript("locale=id", false)).toEqual({ dark: false, colorScheme: "light" });
  });
});

describe("night tokens", () => {
  const css = readFileSync(join(process.cwd(), "app", "globals.css"), "utf-8");

  it("gives every paper colour token a night value", () => {
    const paper = colourTokens(block(css, /^:root[,\s{]/m));
    const night = new Set(colourTokens(block(css, /^\.dark \{/m)));
    expect(paper.length).toBeGreaterThan(20);
    expect(paper.filter((token) => !night.has(token))).toEqual([]);
  });

  it("keeps the bright accent surfaces in paper colours in dark mode", () => {
    const paperHeader = css.slice(css.search(/^:root[,\s{]/m), css.indexOf("{", css.search(/^:root[,\s{]/m)));
    for (const surface of [".bg-pop-yellow", ".band-mint", '.app-main dl > div[class*="border-t"]']) {
      expect(paperHeader).toContain(surface);
    }
  });
});
