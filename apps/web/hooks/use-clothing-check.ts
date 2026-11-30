"use client";

import { type RefObject, useCallback, useEffect, useRef, useState } from "react";

import type { ClothingResult } from "@/lib/vision/clothing";
import { checkClothing } from "@/lib/vision/pose-loop";
import { loadPostureModels } from "@/lib/vision/session-models";

export type ClothingCheckPhase = "idle" | "checking" | "done";

export function useClothingCheck(videoRef: RefObject<HTMLVideoElement | null>, ready: boolean) {
  const [phase, setPhase] = useState<ClothingCheckPhase>("idle");
  const [result, setResult] = useState<ClothingResult | null>(null);
  const run = useRef(0);

  const check = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    const id = ++run.current;
    setPhase("checking");
    const next = await loadPostureModels()
      .then((models) => checkClothing(video, models))
      .catch(() => null);
    if (id !== run.current) return;
    setResult(next);
    setPhase("done");
  }, [videoRef]);

  useEffect(() => {
    if (ready && phase === "idle") void check();
  }, [ready, phase, check]);

  useEffect(
    () => () => {
      run.current += 1;
    },
    [],
  );

  return { phase, result, check };
}
