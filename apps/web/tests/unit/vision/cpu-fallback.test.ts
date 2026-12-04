import session from "@echocv/shared/session.json";
import { describe, expect, it } from "vitest";

import { visionManifest } from "@/lib/vision/models";
import { letterboxForModel, type YoloModel } from "@/lib/vision/onnx";
import { CPU_INPUT_SIZE, postureInputSize } from "@/lib/vision/pose-loop";

const model = (backend: YoloModel["backend"]) => ({ backend }) as YoloModel;

describe("CPU fallback input size (KAN-61)", () => {
  it("comes from shared/session.json and is smaller than the exported size", () => {
    expect(CPU_INPUT_SIZE).toBe(session.cpuFallback.inputSize);
    expect(CPU_INPUT_SIZE).toBeLessThan(visionManifest.models.pose.inputSize);
    expect(CPU_INPUT_SIZE % visionManifest.models.pose.stride).toBe(0);
  });

  it("is used only when the body models run on the CPU", () => {
    expect(postureInputSize({ pose: model("wasm") })).toBe(CPU_INPUT_SIZE);
    expect(postureInputSize({ pose: model("webgpu") })).toBeUndefined();
  });

  it("letterboxes a webcam frame to the smaller size and keeps the stride", () => {
    const full = letterboxForModel("pose", 1280, 720);
    const small = letterboxForModel("pose", 1280, 720, CPU_INPUT_SIZE);
    expect(full.inputWidth).toBe(visionManifest.models.pose.inputSize);
    expect(small.inputWidth).toBe(CPU_INPUT_SIZE);
    expect(small.inputHeight % visionManifest.models.pose.stride).toBe(0);
    expect(small.scale).toBeCloseTo(CPU_INPUT_SIZE / 1280, 6);
  });
});
