"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffect, useRef } from "react";

gsap.registerPlugin(ScrollTrigger);

export function LandingMotion({ children }: { children: React.ReactNode }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scope = root.current;
    if (!scope) return;
    const context = gsap.context(() => {
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from("[data-hero-line]", { yPercent: 110, opacity: 0, duration: 0.9, ease: "power4.out", stagger: 0.14 });
        gsap.from("[data-hero-fade]", { y: 18, opacity: 0, duration: 0.8, ease: "power3.out", stagger: 0.1, delay: 0.45 });
        gsap.fromTo("[data-marker]", { "--w": "0%" }, { "--w": "100%", duration: 0.9, ease: "power3.out", delay: 0.95 });
        gsap.from("[data-tape]", { scaleY: 0.2, opacity: 0, transformOrigin: "bottom", duration: 0.9, ease: "power3.out", delay: 0.6 });

        gsap.utils.toArray<HTMLElement>("[data-stack-card]").forEach((card, i, cards) => {
          const next = cards[i + 1];
          if (!next) return;
          gsap.to(card, {
            scale: 0.94,
            opacity: 0.55,
            ease: "none",
            scrollTrigger: { trigger: next, start: "top 75%", end: "top 20%", scrub: true },
          });
        });

        gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((element) => {
          gsap.from(element, {
            y: 36,
            opacity: 0,
            duration: 0.8,
            ease: "power3.out",
            scrollTrigger: { trigger: element, start: "top 88%", once: true },
          });
        });

        gsap.utils.toArray<HTMLElement>("[data-stagger]").forEach((group) => {
          gsap.from(group.children, {
            y: 32,
            opacity: 0,
            duration: 0.7,
            ease: "power3.out",
            stagger: 0.12,
            scrollTrigger: { trigger: group, start: "top 85%", once: true },
          });
        });

        gsap.utils.toArray<HTMLElement>("[data-draw]").forEach((line) => {
          gsap.fromTo(
            line,
            { scaleX: 0, transformOrigin: "left center" },
            {
              scaleX: 1,
              ease: "none",
              scrollTrigger: { trigger: line, start: "top 85%", end: "top 45%", scrub: 0.6 },
            },
          );
        });

        gsap.utils.toArray<HTMLElement>("[data-parallax]").forEach((element) => {
          const amount = Number(element.dataset.parallax ?? 40);
          gsap.to(element, {
            y: amount,
            ease: "none",
            scrollTrigger: { trigger: element, start: "top bottom", end: "bottom top", scrub: true },
          });
        });

        gsap.utils.toArray<HTMLElement>("[data-playhead]").forEach((head) => {
          gsap.fromTo(
            head,
            { left: "0%" },
            {
              left: head.dataset.playhead ?? "42%",
              duration: 2.2,
              ease: "power2.inOut",
              scrollTrigger: { trigger: head, start: "top 90%", once: true },
            },
          );
        });

        gsap.utils.toArray<HTMLElement>("[data-count]").forEach((element) => {
          const target = Number(element.dataset.count ?? 0);
          const counter = { value: 0 };
          gsap.to(counter, {
            value: target,
            duration: 1.4,
            ease: "power2.out",
            onUpdate: () => {
              element.textContent = String(Math.round(counter.value));
            },
            scrollTrigger: { trigger: element, start: "top 90%", once: true },
          });
        });
      });
    }, scope);
    return () => context.revert();
  }, []);

  return (
    <div ref={root} className="flex flex-1 flex-col">
      {children}
    </div>
  );
}
