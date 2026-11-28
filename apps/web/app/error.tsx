"use client";

import { useEffect } from "react";

import { PlaceholderPage } from "@/components/placeholder-page";
import { TopBar } from "@/components/top-bar";
import { buttonVariants } from "@/components/ui/button";
import { useCopy } from "@/lib/i18n/client";
import { defineCopy } from "@/lib/i18n/locale";

const COPY = defineCopy({
  id: {
    note: "Terjadi gangguan",
    title: "Halaman ini belum bisa dibuka",
    description: "Ada gangguan di pihak kami atau di koneksi internet Anda. Coba lagi sebentar lagi.",
    retry: "Coba lagi",
  },
  en: {
    note: "Something went wrong",
    title: "This page cannot be opened yet",
    description: "Something went wrong on our side or with your internet connection. Try again in a moment.",
    retry: "Try again",
  },
});

export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const t = useCopy(COPY);
  useEffect(() => console.error(error), [error]);
  return (
    <>
      <TopBar note={t.note} />
      <main className="px-4 pt-8 pb-16 md:px-12 md:pt-12">
        <PlaceholderPage title={t.title} description={t.description}>
          <button type="button" onClick={() => retry()} className={buttonVariants({ className: "w-fit" })}>
            {t.retry}
          </button>
        </PlaceholderPage>
      </main>
    </>
  );
}
