"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { PaceMeter } from "@/components/report-parts";

type Issue = { at: number; title: string; tip: string };
type Copy = { play: string; pause: string; hint: string; scrub: string; at: string };

const TICKS = Array.from({ length: 39 }, (_, i) => i + 1);
const SPEED = 10;
const NEAR_SECONDS = 4;

function clock(seconds: number) {
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

export function SampleReport({
  copy,
  issues,
  totalSeconds,
  wpm,
  locale,
}: {
  copy: Copy;
  issues: Issue[];
  totalSeconds: number;
  wpm: number;
  locale: "id" | "en";
}) {
  const [seconds, setSeconds] = useState(issues[0].at * totalSeconds);
  const [playing, setPlaying] = useState(false);
  const last = useRef(0);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    last.current = performance.now();
    const tick = (now: number) => {
      const next = (now - last.current) / 1000;
      last.current = now;
      let reachedEnd = false;
      setSeconds((value) => {
        const advanced = value + next * SPEED;
        reachedEnd = advanced >= totalSeconds;
        return Math.min(advanced, totalSeconds);
      });
      if (reachedEnd) setPlaying(false);
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, totalSeconds]);

  const activeIndex = issues.findIndex((issue) => Math.abs(issue.at * totalSeconds - seconds) <= NEAR_SECONDS);
  const jumpTo = (index: number) => {
    setPlaying(false);
    setSeconds(issues[index].at * totalSeconds);
  };
  const percent = (seconds / totalSeconds) * 100;

  return (
    <div className="flex flex-col gap-6">
      <PaceMeter wpm={wpm} min={90} max={200} targetLow={110} targetHigh={160} locale={locale} />
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (!playing && seconds >= totalSeconds) setSeconds(0);
              setPlaying((value) => !value);
            }}
            className="inline-flex min-h-10 items-center gap-2 rounded-full border-2 border-ink-primary bg-surface-card px-4 text-sm font-semibold text-ink-primary shadow-[2px_2px_0_0_#1c1b18] transition-transform duration-150 active:translate-x-px active:translate-y-px active:shadow-none"
          >
            {playing ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
            {playing ? copy.pause : copy.play}
          </button>
          <span className="font-mono text-sm text-ink-secondary" aria-live="off">
            {clock(seconds)} / {clock(totalSeconds)}
          </span>
        </div>
        <div className="relative h-14 w-full bg-surface-sunken has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink-primary">
          <input
            type="range"
            min={0}
            max={totalSeconds}
            step={1}
            value={Math.round(seconds)}
            aria-label={copy.scrub}
            aria-valuetext={clock(seconds)}
            onChange={(event) => {
              setPlaying(false);
              setSeconds(Number(event.target.value));
            }}
            className="absolute inset-0 z-0 h-full w-full cursor-ew-resize opacity-0"
          />
          {TICKS.map((i) => (
            <span
              key={i}
              aria-hidden="true"
              className={`pointer-events-none absolute bottom-0 w-px bg-ink-primary ${i % 5 === 0 ? "h-[22px]" : "h-[14px]"}`}
              style={{ left: `${i * 2.5}%` }}
            />
          ))}
          {issues.map((issue, i) => (
            <button
              key={issue.title}
              type="button"
              onClick={() => jumpTo(i)}
              aria-label={`${issue.title} ${copy.at} ${clock(issue.at * totalSeconds)}`}
              className="group absolute inset-y-0 z-10 w-5 -translate-x-1/2 cursor-pointer"
              style={{ left: `${issue.at * 100}%` }}
            >
              <span className={`absolute inset-y-0 left-1/2 -translate-x-1/2 ${i === activeIndex ? "w-1 bg-ink-danger" : "w-0.5 bg-warning-fill"}`} />
            </button>
          ))}
          <span className="pointer-events-none absolute -top-1.5 z-20 h-[68px] w-0.5 bg-surface-inverse" style={{ left: `${percent}%` }} />
        </div>
        <div className="flex justify-between font-mono text-xs leading-4 text-ink-tertiary" aria-hidden="true">
          {[0, 0.25, 0.5, 0.75, 1].map((f) => (
            <span key={f}>{clock(f * totalSeconds)}</span>
          ))}
        </div>
      </div>
      <ul>
        {issues.map((issue, i) => {
          const active = i === activeIndex;
          return (
            <li key={issue.title} className="border-t border-border-default">
              <button
                type="button"
                aria-pressed={active}
                onClick={() => jumpTo(i)}
                className={`flex w-full cursor-pointer gap-5 px-2 py-3 text-left ${active ? "bg-surface-accent-subtle" : ""}`}
              >
                <span className="w-14 shrink-0 font-mono text-[13px] leading-6 text-ink-accent">{clock(issue.at * totalSeconds)}</span>
                <span className="flex flex-col gap-1">
                  <span className="text-base leading-6 font-semibold">{issue.title}</span>
                  {active && <span className="text-body-sm text-ink-secondary">{issue.tip}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {activeIndex < 0 && <p className="text-body-sm text-ink-secondary">{copy.hint}</p>}
    </div>
  );
}
