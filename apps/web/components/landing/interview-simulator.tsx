"use client";

import gsap from "gsap";
import { useEffect, useRef, useState } from "react";

import { useReducedMotion } from "@/lib/use-reduced-motion";

type Copy = {
  interviewer: string;
  you: string;
  live: string;
  questions: string[];
  chips: { eye: string; pace: string; fillers: string };
  coach: string[];
};

export function InterviewSimulator({ copy }: { copy: Copy }) {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const questionRef = useRef<HTMLParagraphElement>(null);
  const eyeRef = useRef<HTMLSpanElement>(null);
  const paceRef = useRef<HTMLSpanElement>(null);
  const fillerRef = useRef<HTMLSpanElement>(null);
  const eyeBar = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = questionRef.current;
    const text = copy.questions[index];
    if (!element) return;
    if (reduced) {
      element.textContent = text;
      return;
    }
    const typed = { length: 0 };
    element.textContent = "";
    const tween = gsap.to(typed, {
      length: text.length,
      duration: Math.min(2.4, text.length * 0.035),
      ease: "none",
      onUpdate: () => {
        element.textContent = text.slice(0, Math.round(typed.length));
      },
    });
    const next = window.setTimeout(() => setIndex((i) => (i + 1) % copy.questions.length), 5200);
    return () => {
      tween.kill();
      window.clearTimeout(next);
    };
  }, [index, reduced, copy.questions]);

  useEffect(() => {
    if (reduced) {
      if (eyeRef.current) eyeRef.current.textContent = "82%";
      if (paceRef.current) paceRef.current.textContent = "142";
      if (fillerRef.current) fillerRef.current.textContent = "2";
      return;
    }
    const state = { eye: 76, pace: 138, fillers: 1 };
    const render = () => {
      if (eyeRef.current) eyeRef.current.textContent = `${Math.round(state.eye)}%`;
      if (paceRef.current) paceRef.current.textContent = String(Math.round(state.pace));
      if (fillerRef.current) fillerRef.current.textContent = String(Math.round(state.fillers));
      if (eyeBar.current) eyeBar.current.style.width = `${state.eye}%`;
    };
    render();
    const loop = gsap.timeline({ repeat: -1, onUpdate: render });
    loop
      .to(state, { eye: 88, pace: 146, fillers: 3, duration: 3, ease: "sine.inOut" })
      .to(state, { eye: 71, pace: 158, fillers: 5, duration: 3, ease: "sine.inOut" })
      .to(state, { eye: 84, pace: 141, fillers: 2, duration: 3, ease: "sine.inOut" });
    return () => {
      loop.kill();
    };
  }, [reduced]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
      <div className="sheet flex flex-col gap-5 p-5 md:p-7">
        <div className="flex items-center justify-between gap-3">
          <p className="text-label flex items-center gap-2 text-ink-secondary">
            <span className="grid size-9 place-items-center rounded-full bg-surface-sidebar font-display text-lg text-ink-inverse" aria-hidden="true">
              E
            </span>
            {copy.interviewer}
          </p>
          <span className="stamp text-ink-danger">
            <span className="rec-dot" aria-hidden="true" />
            {copy.live}
          </span>
        </div>
        <div className="sheet-ruled min-h-[132px] rounded-md border border-border-default bg-surface-page px-5 py-4">
          <p ref={questionRef} aria-live="off" className="font-display text-[26px] leading-7 text-ink-primary md:text-[30px] md:leading-[28px]">
            {copy.questions[0]}
          </p>
        </div>
        <div className="flex items-center gap-3 self-end">
          <span className="text-body-sm text-ink-secondary">{copy.you}</span>
          <div className="flex h-8 items-end gap-1" aria-hidden="true">
            {[0.5, 0.9, 0.6, 1, 0.7, 0.4, 0.85, 0.55].map((height, i) => (
              <span
                key={i}
                className="w-1.5 origin-bottom rounded-full bg-ink-accent motion-safe:animate-[wave_1.1s_ease-in-out_infinite]"
                style={{ height: `${height * 100}%`, animationDelay: `${i * 0.09}s` }}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="sheet grid grid-cols-3 gap-2 p-4 text-center">
          <div className="flex flex-col gap-1">
            <span ref={eyeRef} className="font-display text-[34px] leading-9 text-ink-accent">82%</span>
            <span className="text-caption text-ink-secondary">{copy.chips.eye}</span>
          </div>
          <div className="flex flex-col gap-1">
            <span ref={paceRef} className="font-display text-[34px] leading-9 text-ink-primary">142</span>
            <span className="text-caption text-ink-secondary">{copy.chips.pace}</span>
          </div>
          <div className="flex flex-col gap-1">
            <span ref={fillerRef} className="font-display text-[34px] leading-9 text-ink-warning">2</span>
            <span className="text-caption text-ink-secondary">{copy.chips.fillers}</span>
          </div>
          <div className="col-span-3 mt-1 h-1.5 overflow-hidden rounded-full bg-surface-subtle" aria-hidden="true">
            <span ref={eyeBar} className="block h-full w-[82%] rounded-full bg-ink-accent" />
          </div>
        </div>
        <ul className="flex flex-col gap-3">
          {copy.coach.map((tip, i) => (
            <li
              key={tip}
              className="sticky-note text-body-sm px-4 py-3"
              style={{ transform: `rotate(${i % 2 ? 1.4 : -1.2}deg)` }}
            >
              {tip}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
