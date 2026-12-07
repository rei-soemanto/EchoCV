import type { Metadata } from "next";
import { Hanken_Grotesk, IBM_Plex_Mono, Newsreader } from "next/font/google";

import { PaperSwirls } from "@/components/paper-swirls";
import { ScrollMemory } from "@/components/scroll-memory";
import { LocaleProvider } from "@/lib/i18n/client";
import { getLocale } from "@/lib/i18n/server";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

const hanken = Hanken_Grotesk({ variable: "--font-hanken", subsets: ["latin"] });
const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  weight: ["400", "500"],
});
const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: "400",
});

const DESCRIPTION = {
  id: "Latihan wawancara kerja dengan umpan balik yang tenang.",
  en: "Job interview practice with calm, practical feedback.",
};

export async function generateMetadata(): Promise<Metadata> {
  return { title: "EchoCV", description: DESCRIPTION[await getLocale()] };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  return (
    <html
      lang={locale}
      data-scroll-behavior="smooth"
      className={`${hanken.variable} ${newsreader.variable} ${plexMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="isolate flex min-h-full flex-col">
        <PaperSwirls />
        <ScrollMemory />
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
