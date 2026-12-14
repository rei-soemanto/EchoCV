import { describe, expect, it, vi } from "vitest";

import { createBeeper } from "@/lib/audio/beep";

function fakeContext(state = "running") {
  const tones: { start: number; stop: number }[] = [];
  const log = { resumed: 0, closed: 0, peak: 0 };
  const param = () => ({
    value: 0,
    setValueAtTime() {},
    linearRampToValueAtTime: (value: number) => void (log.peak = Math.max(log.peak, value)),
  });
  const context = {
    currentTime: 10,
    state,
    destination: {},
    resume: async () => void log.resumed++,
    close: async () => void log.closed++,
    createGain: () => ({ gain: param(), connect: (next: unknown) => next }),
    createOscillator: () => {
      const tone = { start: 0, stop: 0 };
      tones.push(tone);
      return {
        type: "",
        frequency: param(),
        connect: (next: unknown) => next,
        start: (at: number) => void (tone.start = at),
        stop: (at: number) => void (tone.stop = at),
      };
    },
  };
  return { context: context as unknown as AudioContext, tones, log };
}

describe("createBeeper", () => {
  it("plays one short tone for a single cue", () => {
    const { context, tones } = fakeContext();
    createBeeper(() => context).play("single");
    expect(tones).toHaveLength(1);
    expect(tones[0].stop - tones[0].start).toBeLessThanOrEqual(0.15);
  });

  it("plays two separate tones for a double cue", () => {
    const { context, tones } = fakeContext();
    createBeeper(() => context).play("double");
    expect(tones).toHaveLength(2);
    expect(tones[1].start).toBeGreaterThan(tones[0].stop);
  });

  it("plays more quietly while the microphone is recording", () => {
    const loud = fakeContext();
    const soft = fakeContext();
    createBeeper(() => loud.context).play("single");
    createBeeper(() => soft.context).play("single", true);
    expect(soft.log.peak).toBeGreaterThan(0);
    expect(soft.log.peak).toBeLessThan(loud.log.peak);
  });

  it("resumes a context the browser suspended, then plays", async () => {
    const { context, tones, log } = fakeContext("suspended");
    createBeeper(() => context).play("single");
    await vi.waitFor(() => expect(tones).toHaveLength(1));
    expect(log.resumed).toBe(1);
  });

  it("drops a beep that could only play much later", async () => {
    const { context, tones } = fakeContext("suspended");
    const clock = vi.spyOn(performance, "now").mockReturnValueOnce(0).mockReturnValue(5000);
    createBeeper(() => context).play("single");
    await Promise.resolve();
    await Promise.resolve();
    clock.mockRestore();
    expect(tones).toHaveLength(0);
  });

  it("closes its context and stays silent afterwards", () => {
    const { context, tones, log } = fakeContext();
    const beeper = createBeeper(() => context);
    beeper.play("single");
    beeper.close();
    beeper.play("single");
    expect(log.closed).toBe(1);
    expect(tones).toHaveLength(1);
  });

  it("never throws when the browser has no audio", () => {
    const beeper = createBeeper(() => {
      throw new Error("no audio");
    });
    expect(() => beeper.play("double")).not.toThrow();
    expect(() => beeper.close()).not.toThrow();
  });
});
