"use client";

import { type RefObject, useCallback, useEffect, useRef, useState } from "react";

import { Calibration, calibrationSettings } from "@/lib/vision/calibration";
import { clearBaseline, saveBaseline } from "@/lib/vision/calibration-store";
import { createContext } from "@/lib/vision/canvas";
import {
  EnvironmentCheck,
  environmentSettings,
  type EnvironmentContexts,
  type EnvironmentResult,
  sampleEnvironment,
} from "@/lib/vision/environment";
import type { FaceDelegate, FaceModel } from "@/lib/vision/face";
import { largestFace } from "@/lib/vision/face-features";
import { FACE_INTERVAL_MS, startFaceTracking } from "@/lib/vision/face-loop";
import { loadFaceModel, preloadSessionModels } from "@/lib/vision/session-models";

export type CalibrationPhase = "idle" | "loading" | "running" | "done" | "failed" | "unsupported";

const ENVIRONMENT_EVERY = Math.max(
  1,
  Math.round(calibrationSettings.durationMs / FACE_INTERVAL_MS / environmentSettings.checkSamples),
);

export function useCalibration(videoRef: RefObject<HTMLVideoElement | null>) {
  const [phase, setPhase] = useState<CalibrationPhase>("idle");
  const [progress, setProgress] = useState(0);
  const [faceVisible, setFaceVisible] = useState(false);
  const [delegate, setDelegate] = useState<FaceDelegate | null>(null);
  const [environment, setEnvironment] = useState<EnvironmentResult | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const contexts = useRef<EnvironmentContexts | null>(null);

  const halt = () => {
    stop.current?.();
    stop.current = null;
  };

  useEffect(() => halt, []);

  useEffect(() => preloadSessionModels(), []);

  const start = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    halt();
    clearBaseline();
    setProgress(0);
    setFaceVisible(false);
    setEnvironment(null);
    setPhase("loading");
    let model: FaceModel;
    try {
      model = await loadFaceModel();
    } catch {
      setPhase("unsupported");
      return;
    }
    setDelegate(model.delegate);
    const calibration = new Calibration();
    const check = new EnvironmentCheck();
    let faceFrames = 0;
    setPhase("running");
    stop.current = startFaceTracking(video, model, (features, timeMs, frame) => {
      calibration.add(features, timeMs);
      setProgress(calibration.progress);
      setFaceVisible(features !== null);
      if (features && faceFrames++ % ENVIRONMENT_EVERY === 0) {
        try {
          contexts.current ??= { glare: createContext(1, 1), background: createContext(1, 1) };
          check.add(sampleEnvironment(video, frame.landmarks[largestFace(frame.landmarks)], contexts.current));
        } catch {
          contexts.current = null;
        }
      }
      if (!calibration.done) return;
      halt();
      const result = calibration.result();
      if (result.ok) saveBaseline(result.baseline);
      setEnvironment(result.ok ? check.result() : null);
      setPhase(result.ok ? "done" : "failed");
    });
  }, [videoRef]);

  const secondsLeft = Math.ceil((1 - progress) * (calibrationSettings.durationMs / 1000));
  return { phase, progress, secondsLeft, faceVisible, delegate, environment, start };
}
