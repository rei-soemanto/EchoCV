import Link from "next/link";

import { PlaceholderPage } from "@/components/placeholder-page";
import { TopBar } from "@/components/top-bar";
import { buttonVariants } from "@/components/ui/button";
import { defineCopy } from "@/lib/i18n/locale";
import { getLocale } from "@/lib/i18n/server";

const COPY = defineCopy({
  id: {
    title: "Halaman tidak ditemukan",
    note: "Tidak ditemukan",
    description: "Alamat ini salah, atau halamannya bukan milik akun Anda.",
    home: "Ke beranda",
  },
  en: {
    title: "Page not found",
    note: "Not found",
    description: "This address is wrong, or the page does not belong to your account.",
    home: "Go to home",
  },
});

export async function generateMetadata() {
  return { title: `${COPY[await getLocale()].title} · EchoCV` };
}

export default async function NotFound() {
  const t = COPY[await getLocale()];
  return (
    <>
      <TopBar note={t.note} />
      <main className="px-4 pt-8 pb-16 md:px-12 md:pt-12">
        <PlaceholderPage title={t.title} description={t.description}>
          <Link href="/dashboard" className={buttonVariants({ className: "w-fit" })}>
            {t.home}
          </Link>
        </PlaceholderPage>
      </main>
    </>
  );
}
