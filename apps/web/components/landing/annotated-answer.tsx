"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef } from "react";

gsap.registerPlugin(ScrollTrigger);

export type AnnotatedCopy = {
  title: string;
  lead: string;
  before: string;
  filler1: string;
  between: string;
  filler2: string;
  afterFiller: string;
  pause: string;
  action: string;
  middle: string;
  result: string;
  end: string;
  notes: [string, string, string, string];
};

function Badge({ n }: { n: number }) {
  return (
    <sup className="ml-0.5 inline-grid size-5 -translate-y-1 place-items-center rounded-full bg-ink-inverse align-middle font-mono text-[11px] leading-none text-surface-sidebar">
      {n}
    </sup>
  );
}

export function AnnotatedAnswer({ copy }: { copy: AnnotatedCopy }) {
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const scope = root.current;
    if (!scope) return;
    const context = gsap.context(() => {
      const media = gsap.matchMedia();
      media.add({ motion: "(prefers-reduced-motion: no-preference)", wide: "(min-width: 1024px)" }, (query) => {
        const { motion, wide } = query.conditions ?? {};
        if (!motion) return;
        const notes = gsap.utils.toArray<HTMLElement>("[data-note]");
        const groups = [0, 1, 2, 3].map((n) => gsap.utils.toArray<HTMLElement>(`[data-mark="${n}"]`));
        gsap.set(notes, { opacity: 0.18, x: 24 });
        gsap.set(".mk", { "--w": "0%" });
        gsap.set("[data-ring]", { opacity: 0, scale: 0.85 });
        gsap.set("[data-gap]", { opacity: 0.25 });

        const timeline = gsap.timeline({ paused: !wide, defaults: { ease: "power2.out" } });
        groups.forEach((marks, i) => {
          const at = i * 1.2;
          const parts = [
            { items: marks.filter((m) => m.classList.contains("mk")), vars: { "--w": "100%", duration: 0.6, stagger: 0.15 } },
            { items: marks.filter((m) => m.hasAttribute("data-ring")), vars: { opacity: 1, scale: 1, duration: 0.5 } },
            { items: marks.filter((m) => m.hasAttribute("data-gap")), vars: { opacity: 1, duration: 0.4 } },
          ];
          parts.forEach(({ items, vars }) => {
            if (items.length) timeline.to(items, vars, at);
          });
          timeline.to(notes[i], { opacity: 1, x: 0, duration: 0.5 }, at + 0.1);
        });

        if (wide) {
          ScrollTrigger.create({
            animation: timeline,
            trigger: scope,
            start: "top top",
            end: "+=1500",
            pin: true,
            scrub: 0.6,
            anticipatePin: 1,
          });
        } else {
          ScrollTrigger.create({
            trigger: scope,
            start: "top 65%",
            once: true,
            onEnter: () => {
              timeline.timeScale(1.4).play();
            },
          });
        }
      });
    }, scope);
    return () => context.revert();
  }, []);

  return (
    <section ref={root} id="jawaban-bertanda" className="overflow-x-clip bg-surface-sidebar text-ink-inverse">
      <div className="mx-auto grid min-h-[100dvh] max-w-[1400px] items-center gap-12 px-4 py-20 md:px-12 lg:grid-cols-[1.55fr_1fr] lg:gap-16">
        <div className="flex min-w-0 flex-col gap-8">
          <h2 className="font-display text-[40px] leading-[44px] font-medium md:text-[56px] md:leading-[60px]">{copy.title}</h2>
          <p className="font-display text-[26px] leading-[1.28] md:text-[38px] xl:text-[44px]">
            {copy.before}
            <span data-mark="0" className="mk mk-amber">{copy.filler1}</span>
            <Badge n={1} />
            {copy.between}
            <span data-mark="0" className="mk mk-amber">{copy.filler2}</span>
            {copy.afterFiller}
            <span data-mark="1" data-gap className="gap-pill">{copy.pause}</span>
            <Badge n={2} />{" "}
            <span data-mark="2" className="mk mk-green">{copy.action}</span>
            <Badge n={3} />
            {copy.middle}
            <span data-mark="3" data-ring className="ring-mark">{copy.result}</span>
            <Badge n={4} />
            {copy.end}
          </p>
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <p className="text-body-lg max-w-[420px] opacity-85">{copy.lead}</p>
          <ol className="flex flex-col gap-4">
            {copy.notes.map((note, i) => (
              <li key={note} data-note className="flex items-start gap-4 border-t border-ink-inverse/25 pt-4">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ink-inverse font-mono text-sm text-surface-sidebar">
                  {i + 1}
                </span>
                <p className="text-body">{note}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
