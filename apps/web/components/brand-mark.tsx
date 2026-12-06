import { cn } from "cn";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" focusable="false" className={cn("size-8 shrink-0", className)}>
      <path d="M7 3h14l6 6v20H7z" fill="var(--surface-card)" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M21 3v6h6" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path
        d="M11 20v-3m3 6V14m3 8v-5m3 3v-1"
        stroke="var(--status-warning-fill)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path d="M11 9h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ className, markClassName }: { className?: string; markClassName?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 font-display text-[26px] leading-8 font-medium", className)}>
      <BrandMark className={markClassName} />
      EchoCV
    </span>
  );
}
