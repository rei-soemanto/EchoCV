import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { AnswerTracker } from "@/lib/vision/answer-tracker";
import { BehaviourTracker } from "@/lib/vision/behaviour-tracker";
import {
  centerSquare,
  clothingSettings,
  clothingSummary,
  isClothingDue,
  topPerson,
  upperBodyBox,
} from "@/lib/vision/clothing";
import type { Baseline } from "@/lib/vision/eye-contact";
import { visionManifest } from "@/lib/vision/models";
import { createYoloModel, runOnnx } from "@/lib/vision/onnx";
import type { Detection } from "@/lib/vision/yolo";

const baseline: Baseline = { yaw: 0, pitch: 0, irisX: 0, irisY: 0, smile: 0 };

describe("clothing settings", () => {
  it("reads the formal class and thresholds from the model manifest", () => {
    expect(visionManifest.models.clothing.classes[String(clothingSettings.formalIndex) as "1"]).toBe("formal");
    expect(clothingSettings.inputSize).toBe(224);
    expect(clothingSettings.minConfidence).toBeGreaterThan(0.5);
    expect(clothingSettings.sampleEveryMs).toBeGreaterThan(0);
  });
});

describe("upper body crop", () => {
  it("pads the person box and keeps it inside the frame", () => {
    expect(upperBodyBox([100, 50, 300, 250], 640, 480, 0.05)).toEqual([90, 40, 310, 260]);
    expect(upperBodyBox([0, 0, 640, 480], 640, 480, 0.05)).toEqual([0, 0, 640, 480]);
  });

  it("takes the centred square like the speech service", () => {
    expect(centerSquare([0, 0, 100, 300])).toEqual([0, 100, 100, 200]);
    expect(centerSquare([10, 0, 210, 100])).toEqual([60, 0, 160, 100]);
  });

  it("uses the most confident person", () => {
    const low: Detection = { box: [0, 0, 1, 1], score: 0.4, classId: 0 };
    const high: Detection = { box: [0, 0, 2, 2], score: 0.9, classId: 0 };
    expect(topPerson([low, high])).toBe(high);
    expect(topPerson([])).toBeNull();
  });
});

describe("clothingSummary", () => {
  it("needs the minimum confidence for formal or casual and says unsure otherwise", () => {
    expect(clothingSummary([], 0.8)).toBeNull();
    expect(clothingSummary([0.9, 0.85], 0.8)?.label).toBe("formal");
    expect(clothingSummary([0.1, 0.15], 0.8)?.label).toBe("casual");
    expect(clothingSummary([0.9, 0.1], 0.8)).toEqual({ label: "unsure", formalProb: 0.5, samples: 2 });
  });

  it("samples again only after the interval", () => {
    expect(isClothingDue(null, 0, 5000)).toBe(true);
    expect(isClothingDue(0, 4999, 5000)).toBe(false);
    expect(isClothingDue(0, 5000, 5000)).toBe(true);
  });
});

describe("clothing in the answer metrics", () => {
  const frame = { face: null, people: [], objects: [], behaviours: [], width: 640, height: 480 };

  it("collects the sampled probabilities in the behaviour tracker", () => {
    const tracker = new BehaviourTracker(baseline);
    tracker.add({ ...frame, timeMs: 0, clothing: 0.95 });
    tracker.add({ ...frame, timeMs: 200 });
    tracker.add({ ...frame, timeMs: 5000, clothing: 0.9 });
    expect(tracker.clothing()).toEqual({ label: "formal", formalProb: 0.925, samples: 2 });
  });

  it("has no result when the model never ran", () => {
    const tracker = new BehaviourTracker(baseline);
    tracker.add({ ...frame, timeMs: 0 });
    expect(tracker.clothing()).toBeNull();
  });

  it("adds clothing to the visual metrics only when there is a result", () => {
    const answer = new AnswerTracker(baseline);
    expect(answer.metrics(0, 1000)).not.toHaveProperty("clothing");
    const clothing = { label: "casual" as const, formalProb: 0.1, samples: 3 };
    expect(answer.metrics(0, 1000, [], clothing).clothing).toEqual(clothing);
  });
});

const FIXTURES = resolve(__dirname, "../../../../../ml/data/browser_parity");
const MODEL = resolve(__dirname, "../../../public/models", visionManifest.models.clothing.file);
const ready = existsSync(resolve(FIXTURES, "clothing.json")) && existsSync(MODEL);

function floats(path: string): Float32Array {
  const bytes = readFileSync(path);
  return new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
}

describe.skipIf(!ready)("ONNX Runtime Web matches the exported clothing model", () => {
  it("returns the same probabilities for the fixture crop", async () => {
    const model = await createYoloModel("clothing", ["wasm"], new Uint8Array(readFileSync(MODEL)));
    const size = clothingSettings.inputSize;
    const { data } = await runOnnx(model, floats(resolve(FIXTURES, "clothing.input.bin")), [1, 3, size, size]);
    const expected = floats(resolve(FIXTURES, "clothing.output.bin"));
    expect(data.length).toBe(expected.length);
    data.forEach((value, i) => expect(value).toBeCloseTo(expected[i], 4));
  });
});
