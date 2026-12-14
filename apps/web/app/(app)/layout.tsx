import { AppSidebar } from "@/components/app-sidebar";
import { Sparkle, StarBurst } from "@/components/landing/stickers";
import { LocalVideoCleanup } from "@/components/local-video-cleanup";
import { requireProfile } from "@/lib/db/current-profile";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const account = await requireProfile();
  return (
    <div className="flex flex-1 flex-col md:flex-row">
      <LocalVideoCleanup />
      <AppSidebar {...account} />
      <main className="app-main flex min-w-0 flex-1 flex-col overflow-x-clip px-4 pt-8 pb-16 md:px-12 md:pt-12">
        <StarBurst className="float top-6 right-6 hidden size-16 opacity-90 [--r:10deg] xl:block" />
        <Sparkle className="float float-b top-24 right-28 hidden size-9 [--r:0deg] xl:block" fill="var(--pop-mint)" />
        <div className="relative flex flex-1 flex-col">{children}</div>
      </main>
    </div>
  );
}
