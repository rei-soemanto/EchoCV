import Image from "next/image";
import { cn } from "cn";

const TONES = {
  accent: { box: "bg-pop-mint", text: "text-ink-primary", icon: null },
  neutral: { box: "bg-surface-card", text: "text-ink-secondary", icon: null },
  success: { box: "bg-pop-mint", text: "text-ink-primary", icon: "/icons/badge-success.svg" },
  warning: { box: "bg-pop-yellow", text: "text-ink-primary", icon: "/icons/badge-warning.svg" },
  danger: { box: "bg-pop-pink", text: "text-ink-primary", icon: "/icons/badge-danger.svg" },
} as const;

export type BadgeTone = keyof typeof TONES;

export function Badge({
  tone = "accent",
  children,
  className,
}: {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}) {
  const t = TONES[tone];
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-ink-primary px-2.5 py-px text-xs leading-[18px] font-medium whitespace-nowrap",
        t.box,
        t.text,
        className,
      )}
    >
      {t.icon && <Image src={t.icon} alt="" width={14} height={14} />}
      {children}
    </span>
  );
}
