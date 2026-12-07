"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const PREFIX = "echocv-scroll:";
const MAX_FRAMES = 40;
let cameBack = false;

function remember() {
  sessionStorage.setItem(PREFIX + window.location.pathname, String(Math.round(window.scrollY)));
}

export function ScrollMemory() {
  const pathname = usePathname();

  useEffect(() => {
    const { pushState, replaceState } = window.history;
    window.history.pushState = function (...args) {
      remember();
      return pushState.apply(this, args);
    };
    window.history.replaceState = function (...args) {
      if (args[2] !== undefined && new URL(String(args[2]), window.location.href).pathname !== window.location.pathname) remember();
      return replaceState.apply(this, args);
    };
    const onPopState = () => {
      cameBack = true;
    };
    window.addEventListener("popstate", onPopState);
    window.addEventListener("pagehide", remember);
    return () => {
      window.history.pushState = pushState;
      window.history.replaceState = replaceState;
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("pagehide", remember);
    };
  }, []);

  useEffect(() => {
    if (!cameBack) return;
    cameBack = false;
    const saved = Number(sessionStorage.getItem(PREFIX + pathname));
    if (!(saved > 0)) return;
    let frame = 0;
    let tries = 0;
    const restore = () => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo({ top: Math.min(saved, Math.max(maxScroll, 0)), behavior: "instant" });
      tries += 1;
      if (Math.abs(window.scrollY - saved) > 2 && tries < MAX_FRAMES) frame = requestAnimationFrame(restore);
    };
    frame = requestAnimationFrame(restore);
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  return null;
}
