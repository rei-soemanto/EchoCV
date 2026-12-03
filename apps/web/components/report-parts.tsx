
const TICKS = Array.from({ length: 39 }, (_, i) => i + 1);

export function TimecodeTape({
  issues,
  playhead,
  scale,
  spans = [],
}: {
  issues: number[];
  playhead?: number;
  scale: string[];
  spans?: { start: number; end: number }[];
}) {
  return (
    <div className="flex w-full flex-col gap-2">
      <div className="relative h-14 w-full bg-surface-sunken" aria-hidden="true">
        {TICKS.map((i) => (
          <span
            key={i}
            className={`absolute bottom-0 w-px bg-ink-primary ${i % 5 === 0 ? "h-[22px]" : "h-[14px]"}`}
            style={{ left: `${i * 2.5}%` }}
          />
        ))}
        {spans.map((span, i) => (
          <span
            key={`span-${i}`}
            className="absolute inset-y-0 bg-warning-fill/30"
            style={{ left: `${span.start * 100}%`, width: `${Math.max(0.5, (span.end - span.start) * 100)}%` }}
          />
        ))}
        {issues.map((x, i) => (
          <span key={i} className="absolute inset-y-0 w-0.5 bg-warning-fill" style={{ left: `${x * 100}%` }} />
        ))}
        {playhead !== undefined && (
          <span className="absolute -top-1.5 h-[68px] w-0.5 bg-surface-inverse" style={{ left: `${playhead * 100}%` }} />
        )}
      </div>
      <Scale values={scale} />
    </div>
  );
}

const PACE_COPY = {
  id: { wpm: "kata per menit", target: (low: number, high: number) => `Target latihan ${low} sampai ${high}` },
  en: { wpm: "words per minute", target: (low: number, high: number) => `Practice target ${low} to ${high}` },
};

export function PaceMeter({
  wpm,
  min,
  max,
  targetLow,
  targetHigh,
  locale = "id",
}: {
  wpm: number;
  min: number;
  max: number;
  targetLow: number;
  targetHigh: number;
  locale?: "id" | "en";
}) {
  const t = PACE_COPY[locale];
  const at = (v: number) => `${((v - min) / (max - min)) * 100}%`;
  return (
    <div className="flex w-full flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="font-display text-[40px] leading-[44px]">
          {wpm} {t.wpm}
        </p>
        <p className="text-body-sm text-ink-secondary">{t.target(targetLow, targetHigh)}</p>
      </div>
      <div className="relative h-14 w-full bg-surface-sunken" aria-hidden="true">
        <span
          className="absolute inset-y-0 bg-success-fill/30"
          style={{ left: at(targetLow), right: `calc(100% - ${at(targetHigh)})` }}
        />
        <span className="absolute -top-1.5 h-[68px] w-0.5 rounded-full bg-surface-inverse" style={{ left: at(wpm) }} />
      </div>
      <div className="relative h-4 font-mono text-xs leading-4 text-ink-tertiary" aria-hidden="true">
        <span className="absolute left-0">{min}</span>
        <span className="absolute -translate-x-1/2" style={{ left: at(targetLow) }}>
          {targetLow}
        </span>
        <span className="absolute -translate-x-1/2" style={{ left: at(targetHigh) }}>
          {targetHigh}
        </span>
        <span className="absolute right-0">{max}</span>
      </div>
    </div>
  );
}

function Scale({ values }: { values: string[] }) {
  return (
    <div className="flex justify-between font-mono text-xs leading-4 text-ink-tertiary" aria-hidden="true">
      {values.map((v) => (
        <span key={v}>{v}</span>
      ))}
    </div>
  );
}

export function FeedbackMarker({ time, title, tip }: { time: string; title: string; tip: string }) {
  return (
    <div className="flex w-full gap-5 border-t border-border-default py-4">
      <p className="w-28 shrink-0 font-mono text-[13px] leading-5 text-ink-accent sm:w-38">{time}</p>
      <div className="flex flex-col gap-1">
        <p className="text-base leading-6 font-semibold">{title}</p>
        <p className="text-body-sm text-ink-secondary">{tip}</p>
      </div>
    </div>
  );
}
