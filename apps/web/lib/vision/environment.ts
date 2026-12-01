import thresholds from "@echocv/shared/thresholds.json";

import type { Canvas2D } from "./canvas";
import { median } from "./eye-contact";
import { faceBox, type FaceBox, type Point } from "./face-features";

export type GlareSettings = {
  width: number;
  brightLuma: number;
  minFraction: number;
  lensWidth: number;
  lensHeight: number;
};

export type BackgroundSettings = {
  width: number;
  edgeThreshold: number;
  busyFraction: number;
  personHalfWidth: number;
  personTop: number;
};

export type EnvironmentSettings = {
  checkSamples: number;
  glare: GlareSettings;
  background: BackgroundSettings;
};

export type Gray = { data: Float32Array; width: number; height: number };

export type EnvironmentSample = { glare: number; busy: number };

export type EnvironmentResult = { glare: boolean; busyBackground: boolean; samples: number };

const env = thresholds.environment;

export const environmentSettings: EnvironmentSettings = {
  checkSamples: env.checkSamples,
  glare: {
    width: env.glare.width,
    brightLuma: env.glare.brightLuma,
    minFraction: env.glare.minFraction,
    lensWidth: env.glare.lensWidth,
    lensHeight: env.glare.lensHeight,
  },
  background: {
    width: env.background.width,
    edgeThreshold: env.background.edgeThreshold,
    busyFraction: env.background.busyFraction,
    personHalfWidth: env.background.personHalfWidth,
    personTop: env.background.personTop,
  },
};

export const RIGHT_EYE_CORNERS: [number, number] = [33, 133];
export const LEFT_EYE_CORNERS: [number, number] = [362, 263];

export function toGray(rgba: Uint8ClampedArray, width: number, height: number): Gray {
  const data = new Float32Array(width * height);
  for (let i = 0, p = 0; p < data.length; i += 4, p++) {
    data[p] = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
  }
  return { data, width, height };
}

export function personBounds(
  width: number,
  height: number,
  face: FaceBox,
  settings: BackgroundSettings = environmentSettings.background,
): { x1: number; x2: number; y1: number } {
  const x1 = Math.floor((face.fx - settings.personHalfWidth * face.fw) * width);
  const x2 = Math.ceil((face.fx + settings.personHalfWidth * face.fw) * width);
  const y1 = Math.floor((face.fy - settings.personTop * face.fh) * height);
  return { x1: Math.max(0, x1), x2: Math.min(width, x2), y1: Math.max(0, y1) };
}

export function backgroundBusyness(
  gray: Gray,
  face: FaceBox,
  settings: BackgroundSettings = environmentSettings.background,
): number {
  const { data, width, height } = gray;
  const person = personBounds(width, height, face, settings);
  let edges = 0;
  let total = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (y >= person.y1 && x >= person.x1 && x < person.x2) continue;
      total++;
      const i = y * width + x;
      const dx = x < width - 1 ? Math.abs(data[i + 1] - data[i]) : 0;
      const dy = y < height - 1 ? Math.abs(data[i + width] - data[i]) : 0;
      if (dx + dy >= settings.edgeThreshold) edges++;
    }
  }
  return total ? edges / total : 0;
}

export function lensBox(
  points: Point[],
  corners: [number, number],
  settings: GlareSettings = environmentSettings.glare,
): [number, number, number, number] {
  const a = points[corners[0]];
  const b = points[corners[1]];
  const eyeWidth = Math.hypot(b.x - a.x, b.y - a.y);
  const cx = (a.x + b.x) / 2;
  const cy = (a.y + b.y) / 2;
  const halfW = (settings.lensWidth * eyeWidth) / 2;
  const halfH = (settings.lensHeight * eyeWidth) / 2;
  return [Math.floor(cx - halfW), Math.floor(cy - halfH), Math.ceil(cx + halfW), Math.ceil(cy + halfH)];
}

export function glareFraction(
  gray: Gray,
  points: Point[],
  settings: GlareSettings = environmentSettings.glare,
): number {
  let hits = 0;
  let total = 0;
  for (const corners of [RIGHT_EYE_CORNERS, LEFT_EYE_CORNERS]) {
    const [x1, y1, x2, y2] = lensBox(points, corners, settings);
    for (let y = Math.max(0, y1); y < Math.min(gray.height, y2); y++) {
      for (let x = Math.max(0, x1); x < Math.min(gray.width, x2); x++) {
        total++;
        if (gray.data[y * gray.width + x] >= settings.brightLuma) hits++;
      }
    }
  }
  return total ? hits / total : 0;
}

export class EnvironmentCheck {
  private readonly settings: EnvironmentSettings;
  private readonly samples: EnvironmentSample[] = [];

  constructor(settings: EnvironmentSettings = environmentSettings) {
    this.settings = settings;
  }

  add(sample: EnvironmentSample): void {
    this.samples.push(sample);
  }

  result(): EnvironmentResult | null {
    if (this.samples.length === 0) return null;
    return {
      glare: median(this.samples.map((s) => s.glare)) >= this.settings.glare.minFraction,
      busyBackground: median(this.samples.map((s) => s.busy)) >= this.settings.background.busyFraction,
      samples: this.samples.length,
    };
  }
}

export type EnvironmentContexts = { glare: Canvas2D; background: Canvas2D };

function grayAtWidth(context: Canvas2D, source: HTMLVideoElement, width: number): Gray {
  const height = Math.max(1, Math.round((source.videoHeight * width) / source.videoWidth));
  context.canvas.width = width;
  context.canvas.height = height;
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, width, height);
  return toGray(context.getImageData(0, 0, width, height).data, width, height);
}

export function sampleEnvironment(
  video: HTMLVideoElement,
  landmarks: Point[],
  contexts: EnvironmentContexts,
  settings: EnvironmentSettings = environmentSettings,
): EnvironmentSample {
  const glareGray = grayAtWidth(contexts.glare, video, settings.glare.width);
  const points = landmarks.map((p) => ({ x: p.x * glareGray.width, y: p.y * glareGray.height }));
  const backgroundGray = grayAtWidth(contexts.background, video, settings.background.width);
  return {
    glare: glareFraction(glareGray, points, settings.glare),
    busy: backgroundBusyness(backgroundGray, faceBox(points, glareGray.width, glareGray.height), settings.background),
  };
}
