import { rgbaToTensor } from "./letterbox";
import { visionManifest } from "./models";
import { runOnnx, type YoloModel } from "./onnx";
import type { Box, Detection } from "./yolo";

export type ClothingLabel = "formal" | "casual" | "unsure";

export type ClothingResult = { label: ClothingLabel; formalProb: number; samples: number };

export type ClothingSettings = {
  inputSize: number;
  formalIndex: number;
  minConfidence: number;
  sampleEveryMs: number;
  calibrationSamples: number;
  cropPad: number;
};

const spec = visionManifest.models.clothing;

export const clothingSettings: ClothingSettings = {
  inputSize: spec.inputSize,
  formalIndex: Number(Object.entries(spec.classes).find(([, name]) => name === "formal")?.[0]),
  minConfidence: spec.minConfidence,
  sampleEveryMs: spec.sampleEverySeconds * 1000,
  calibrationSamples: spec.calibrationSamples,
  cropPad: spec.cropPad,
};

export function upperBodyBox(person: Box, width: number, height: number, pad: number): Box {
  const [x1, y1, x2, y2] = person;
  const padX = (x2 - x1) * pad;
  const padY = (y2 - y1) * pad;
  return [
    Math.max(0, Math.round(x1 - padX)),
    Math.max(0, Math.round(y1 - padY)),
    Math.min(width, Math.round(x2 + padX)),
    Math.min(height, Math.round(y2 + padY)),
  ];
}

export function centerSquare(box: Box): Box {
  const [x1, y1, x2, y2] = box;
  const side = Math.min(x2 - x1, y2 - y1);
  const left = x1 + Math.floor((x2 - x1 - side) / 2);
  const top = y1 + Math.floor((y2 - y1 - side) / 2);
  return [left, top, left + side, top + side];
}

export function topPerson(people: Detection[]): Detection | null {
  return people.reduce<Detection | null>((best, p) => (best === null || p.score > best.score ? p : best), null);
}

export function clothingSummary(formalProbs: number[], minConfidence: number): ClothingResult | null {
  if (formalProbs.length === 0) return null;
  const mean = formalProbs.reduce((sum, p) => sum + p, 0) / formalProbs.length;
  const label: ClothingLabel = mean >= minConfidence ? "formal" : mean <= 1 - minConfidence ? "casual" : "unsure";
  return { label, formalProb: Math.round(mean * 1000) / 1000, samples: formalProbs.length };
}

export function isClothingDue(lastMs: number | null, timeMs: number, everyMs: number): boolean {
  return lastMs === null || timeMs - lastMs >= everyMs;
}

type Canvas2D = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

export async function classifyClothing(
  model: YoloModel,
  source: CanvasImageSource,
  width: number,
  height: number,
  people: Detection[],
  context: Canvas2D,
  settings: ClothingSettings = clothingSettings,
): Promise<number | null> {
  const person = topPerson(people);
  if (!person) return null;
  const [x1, y1, x2] = centerSquare(upperBodyBox(person.box, width, height, settings.cropPad));
  const side = x2 - x1;
  if (side < 2) return null;
  const size = settings.inputSize;
  context.canvas.width = size;
  context.canvas.height = size;
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "medium";
  context.drawImage(source, x1, y1, side, side, 0, 0, size, size);
  const input = rgbaToTensor(context.getImageData(0, 0, size, size).data, size, size);
  const { data } = await runOnnx(model, input, [1, 3, size, size]);
  return data[settings.formalIndex];
}
