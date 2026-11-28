import { TopBar } from "@/components/top-bar";
import { getLocale } from "@/lib/i18n/server";

import { DeviceCheck } from "./device-check";

const COPY = {
  id: { title: "Periksa perangkat", note: "Kalibrasi: sebelum sesi dimulai" },
  en: { title: "Check your devices", note: "Calibration: before the session starts" },
};

export async function generateMetadata() {
  return { title: `${COPY[await getLocale()].title} · EchoCV` };
}

export default async function DeviceCheckPage(props: PageProps<"/practice/check">) {
  const { session } = await props.searchParams;
  const t = COPY[await getLocale()];
  return (
    <>
      <TopBar note={t.note} language="profile" />
      <main className="flex flex-1 flex-col">
        <DeviceCheck sessionId={typeof session === "string" ? session : undefined} />
      </main>
    </>
  );
}
