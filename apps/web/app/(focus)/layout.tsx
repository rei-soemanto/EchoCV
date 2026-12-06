import { requireProfile } from "@/lib/db/current-profile";

export default async function FocusLayout({ children }: LayoutProps<"/">) {
  await requireProfile();
  return <div className="focus-main flex flex-1 flex-col">{children}</div>;
}
