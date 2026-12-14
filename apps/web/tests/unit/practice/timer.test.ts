import session from "@echocv/shared/session.json";
import { describe, expect, it } from "vitest";

import { isTimeWarning, phaseLimitMs, timerCue, type TimedPhase } from "@/lib/practice/room";

function cuesOver(phase: TimedPhase, tickMs: (n: number) => number) {
  const heard: string[] = [];
  let previous = phaseLimitMs(phase);
  for (let n = 0; previous > 0; n++) {
    const remaining = previous - tickMs(n);
    const cue = timerCue(phase, previous, remaining);
    if (cue) heard.push(`${cue}@${Math.ceil(remaining / 1000)}`);
    previous = remaining;
  }
  return heard;
}

describe("timer settings", () => {
  it("keeps every warning inside its phase", () => {
    expect(session.timer.prepWarningSeconds).toBeLessThan(session.prepSeconds);
    expect(session.timer.answerWarningSeconds).toBeLessThan(session.maxAnswerSeconds);
    expect(session.timer.answerFinalBeepSeconds).toBeLessThan(session.timer.answerWarningSeconds);
  });

  it("takes the phase limits from the shared session settings", () => {
    expect(phaseLimitMs("prep")).toBe(session.prepSeconds * 1000);
    expect(phaseLimitMs("recording")).toBe(session.maxAnswerSeconds * 1000);
  });
});

describe("isTimeWarning", () => {
  it("starts when the clock shows 5 seconds while reading and 15 while answering", () => {
    expect(isTimeWarning("prep", 5001)).toBe(false);
    expect(isTimeWarning("prep", 5000)).toBe(true);
    expect(isTimeWarning("recording", 15_001)).toBe(false);
    expect(isTimeWarning("recording", 15_000)).toBe(true);
    expect(isTimeWarning("recording", 0)).toBe(true);
  });
});

describe("timerCue", () => {
  const reading = ["single@5", "single@4", "single@3", "single@2", "single@1"];
  const answering = ["double@15", ...reading];

  it("beeps once per second for the last 5 seconds of reading", () => {
    expect(cuesOver("prep", () => 250)).toEqual(reading);
  });

  it("double beeps at 15 seconds and beeps for the last 5 seconds of answering", () => {
    expect(cuesOver("recording", () => 250)).toEqual(answering);
  });

  it("never repeats or misses a beep when ticks are late or uneven", () => {
    const uneven = [251, 263, 480, 249, 702, 250];
    expect(cuesOver("prep", (n) => uneven[n % uneven.length])).toEqual(reading);
    expect(cuesOver("recording", (n) => uneven[n % uneven.length])).toEqual(answering);
  });

  it("gives one beep, not a burst, after a long stall", () => {
    expect(timerCue("recording", 20_000, 2500)).toBe("single");
    expect(timerCue("recording", 20_000, 9000)).toBe("double");
  });

  it("stays silent at zero", () => {
    expect(timerCue("prep", 300, 0)).toBeNull();
    expect(timerCue("prep", 300, -50)).toBeNull();
  });
});
