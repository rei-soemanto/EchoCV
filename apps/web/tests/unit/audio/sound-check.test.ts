import { describe, expect, it } from "vitest";

import { quantile, SoundCheck, type SoundCheckSettings, soundCheckSettings } from "@/lib/audio/sound-check";

const settings: SoundCheckSettings = {
  minLevel: 0.05,
  floorRatio: 3,
  passMs: 1500,
  windowMs: 3000,
  percentile: 0.2,
  loudLevel: 0.08,
};

function feed(check: SoundCheck, levels: number[], startMs = 0, stepMs = 66) {
  return levels.map((level, i) => check.add(level, startMs + i * stepMs)).at(-1)!;
}

describe("sound check settings", () => {
  it("reads positive values from shared/session.json", () => {
    expect(soundCheckSettings.minLevel).toBeGreaterThan(0);
    expect(soundCheckSettings.floorRatio).toBeGreaterThanOrEqual(1);
    expect(soundCheckSettings.passMs).toBeGreaterThan(0);
    expect(soundCheckSettings.loudLevel).toBeGreaterThan(soundCheckSettings.minLevel);
  });
});

describe("quantile", () => {
  it("interpolates between sorted values", () => {
    expect(quantile([], 0.2)).toBe(0);
    expect(quantile([4, 1, 3, 2], 0)).toBe(1);
    expect(quantile([4, 1, 3, 2], 1)).toBe(4);
    expect(quantile([0, 10], 0.2)).toBeCloseTo(2);
  });
});

describe("SoundCheck", () => {
  it("passes after enough speech above the minimum level", () => {
    const check = new SoundCheck(settings);
    const quiet = feed(check, Array(50).fill(0.01));
    expect(quiet.passed).toBe(false);
    const speech = feed(check, Array(30).fill(0.4), 50 * 66);
    expect(speech.passed).toBe(true);
    expect(speech.progress).toBe(1);
  });

  it("counts speech time across pauses", () => {
    const check = new SoundCheck(settings);
    const levels = Array.from({ length: 120 }, (_, i) => (i % 4 === 0 ? 0.01 : 0.3));
    expect(feed(check, levels).passed).toBe(true);
  });

  it("does not pass on a whisper below the minimum level", () => {
    const check = new SoundCheck(settings);
    expect(feed(check, Array(100).fill(0.03)).passed).toBe(false);
  });

  it("needs the voice to stand out from a noisy room", () => {
    const check = new SoundCheck(settings);
    const state = feed(check, Array(100).fill(0.12));
    expect(state.passed).toBe(false);
    expect(state.loud).toBe(true);
  });

  it("only calls a room loud after a full window", () => {
    const check = new SoundCheck(settings);
    expect(feed(check, Array(20).fill(0.2)).loud).toBe(false);
  });

  it("keeps a quiet room quiet while the user talks", () => {
    const check = new SoundCheck(settings);
    feed(check, Array(50).fill(0.01));
    expect(feed(check, Array(80).fill(0.5), 50 * 66).loud).toBe(false);
  });
});
