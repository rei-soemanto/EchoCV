"use client";

import gsap from "gsap";
import { useEffect, useRef } from "react";

import { useReducedMotion } from "@/lib/use-reduced-motion";

type Pin = { at: number; label: string };

function formatTime(fraction: number, totalSeconds: number): string {
  const seconds = Math.round(fraction * totalSeconds);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function HeroTape({ pins, totalSeconds, caption }: { pins: Pin[]; totalSeconds: number; caption: string }) {
  const reduced = useReducedMotion();
  const head = useRef<HTMLDivElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const pinNodes = useRef<HTMLLIElement[]>([]);

  useEffect(() => {
    const headNode = head.current;
    if (!headNode) return;
    const nodes = pinNodes.current;
    if (reduced) {
      gsap.set(headNode, { left: "42%" });
      nodes.forEach((node) => node.setAttribute("data-hit", "true"));
      return;
    }
    nodes.forEach((node) => node.removeAttribute("data-hit"));
    const sweep = { value: 0 };
    const timeline = gsap.timeline({ repeat: -1, repeatDelay: 1.6 });
    timeline.to(sweep, {
      value: 1,
      duration: 11,
      ease: "none",
      onUpdate: () => {
        headNode.style.left = `${sweep.value * 100}%`;
        if (clock.current) clock.current.textContent = formatTime(sweep.value, totalSeconds);
        pins.forEach((pin, i) => {
          if (sweep.value >= pin.at) nodes[i]?.setAttribute("data-hit", "true");
        });
      },
    });
    timeline.add(() => {
      nodes.forEach((node) => node.removeAttribute("data-hit"));
    });
    return () => {
      timeline.kill();
    };
  }, [reduced, pins, totalSeconds]);

  return (
    <figure className="relative" aria-label={caption}>
      <ul className="relative h-24 md:h-28">
        {pins.map((pin, i) => (
          <li
            key={pin.label}
            ref={(node) => {
              if (node) pinNodes.current[i] = node;
            }}
            className="hero-pin absolute bottom-0 flex -translate-x-1/2 flex-col items-center"
            style={{ left: `${pin.at * 100}%` }}
          >
            <span className="text-caption hero-pin-label rounded-md bg-ink-primary px-2.5 py-1 font-medium whitespace-nowrap text-ink-inverse">
              {pin.label}
            </span>
            <span className="hero-pin-stem block h-8 w-0.5 bg-ink-danger md:h-10" />
          </li>
        ))}
      </ul>
      <div className="tape relative h-16 border-y-2 border-ink-primary bg-surface-card md:h-20" aria-hidden="true">
        <div ref={head} className="absolute top-[-10px] bottom-[-10px] w-1 bg-ink-primary" style={{ left: "0%" }}>
          <span ref={clock} className="absolute -top-7 left-1/2 -translate-x-1/2 rounded bg-pop-coral px-1.5 font-mono text-xs text-ink-primary">
            0:00
          </span>
        </div>
      </div>
      <figcaption className="sr-only">{caption}</figcaption>
    </figure>
  );
}
