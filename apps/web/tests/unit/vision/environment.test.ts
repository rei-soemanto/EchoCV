import { describe, expect, it } from "vitest";

import {
  backgroundBusyness,
  EnvironmentCheck,
  environmentSettings,
  glareFraction,
  type Gray,
  lensBox,
  personBounds,
  RIGHT_EYE_CORNERS,
  toGray,
} from "@/lib/vision/environment";
import type { Point } from "@/lib/vision/face-features";

function gray(width: number, height: number, value: (x: number, y: number) => number): Gray {
  const data = new Float32Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data[y * width + x] = value(x, y);
  return { data, width, height };
}

function landmarks(): Point[] {
  const points = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }));
  points[33] = { x: 20, y: 20 };
  points[133] = { x: 40, y: 20 };
  points[362] = { x: 60, y: 20 };
  points[263] = { x: 80, y: 20 };
  return points;
}

const face = { fx: 0.5, fy: 0.5, fw: 0.1, fh: 0.2 };

describe("environment settings", () => {
  it("reads the calibrated cut-offs from shared/thresholds.json", () => {
    expect(environmentSettings.checkSamples).toBeGreaterThan(0);
    expect(environmentSettings.glare.minFraction).toBeGreaterThan(0);
    expect(environmentSettings.glare.brightLuma).toBeLessThanOrEqual(255);
    expect(environmentSettings.background.busyFraction).toBeGreaterThan(0);
    expect(environmentSettings.background.busyFraction).toBeLessThan(1);
  });
});

describe("toGray", () => {
  it("uses the same luma weights as the calibration script", () => {
    const { data } = toGray(new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]), 2, 1);
    expect(data[0]).toBeCloseTo(76.245, 3);
    expect(data[1]).toBeCloseTo(29.07, 3);
  });
});

describe("background busyness", () => {
  it("covers the face column down to the bottom of the frame", () => {
    expect(personBounds(20, 10, face)).toEqual({ x1: 6, x2: 14, y1: 3 });
  });

  it("counts edges only outside the person", () => {
    const stripes = gray(80, 40, (x) => (x % 2 === 0 ? 255 : 0));
    expect(backgroundBusyness(stripes, face)).toBeGreaterThan(0.4);
    const plain = gray(80, 40, (x, y) => (y >= 20 && x >= 32 && x < 48 ? (x % 2) * 255 : 120));
    expect(backgroundBusyness(plain, face)).toBe(0);
  });
});

describe("glasses glare", () => {
  it("draws a lens box wider than the eye corners", () => {
    const [x1, y1, x2, y2] = lensBox(landmarks(), RIGHT_EYE_CORNERS);
    expect(x1).toBeLessThan(20);
    expect(x2).toBeGreaterThan(40);
    expect(y1).toBeLessThan(20);
    expect(y2).toBeGreaterThan(20);
  });

  it("is the bright share of both lenses", () => {
    expect(glareFraction(gray(100, 50, () => 90), landmarks())).toBe(0);
    const spot = gray(100, 50, (x, y) => (y >= 15 && y < 25 && x >= 25 && x < 35 ? 250 : 90));
    const share = glareFraction(spot, landmarks());
    expect(share).toBeGreaterThan(0);
    expect(share).toBeLessThan(0.5);
  });
});

describe("EnvironmentCheck", () => {
  it("has no result before any sample", () => {
    expect(new EnvironmentCheck().result()).toBeNull();
  });

  it("warns on the median sample so one odd frame does not decide", () => {
    const check = new EnvironmentCheck();
    const { glare, background } = environmentSettings;
    check.add({ glare: glare.minFraction * 5, busy: 0 });
    check.add({ glare: 0, busy: 0 });
    check.add({ glare: 0, busy: background.busyFraction * 2 });
    expect(check.result()).toEqual({ glare: false, busyBackground: false, samples: 3 });
    check.add({ glare: glare.minFraction * 2, busy: background.busyFraction * 2 });
    check.add({ glare: glare.minFraction * 2, busy: background.busyFraction * 2 });
    expect(check.result()).toEqual({ glare: true, busyBackground: true, samples: 5 });
  });
});
