import session from "@echocv/shared/session.json";

export type SoundCheckSettings = {
  minLevel: number;
  floorRatio: number;
  passMs: number;
  windowMs: number;
  percentile: number;
  loudLevel: number;
};

export type SoundCheckState = {
  passed: boolean;
  progress: number;
  loud: boolean;
};

export const soundCheckSettings: SoundCheckSettings = {
  minLevel: session.soundCheck.minLevel,
  floorRatio: session.soundCheck.floorRatio,
  passMs: session.soundCheck.passSeconds * 1000,
  windowMs: session.roomNoise.windowSeconds * 1000,
  percentile: session.roomNoise.percentile,
  loudLevel: session.roomNoise.loudLevel,
};

const MAX_STEP_MS = 250;

export function quantile(values: number[], q: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const position = (sorted.length - 1) * Math.min(1, Math.max(0, q));
  const low = Math.floor(position);
  const high = Math.ceil(position);
  return sorted[low] + (sorted[high] - sorted[low]) * (position - low);
}

export class SoundCheck {
  private readonly settings: SoundCheckSettings;
  private readonly window: { timeMs: number; level: number }[] = [];
  private startMs: number | null = null;
  private lastMs: number | null = null;
  private heardMs = 0;
  private quietestFloor: number | null = null;

  constructor(settings: SoundCheckSettings = soundCheckSettings) {
    this.settings = settings;
  }

  add(level: number, timeMs: number): SoundCheckState {
    this.startMs ??= timeMs;
    const step = this.lastMs === null ? 0 : Math.min(MAX_STEP_MS, Math.max(0, timeMs - this.lastMs));
    this.lastMs = timeMs;
    this.window.push({ timeMs, level });
    while (this.window.length && this.window[0].timeMs <= timeMs - this.settings.windowMs) this.window.shift();
    if (timeMs - this.startMs >= this.settings.windowMs) {
      const floor = quantile(
        this.window.map((s) => s.level),
        this.settings.percentile,
      );
      this.quietestFloor = this.quietestFloor === null ? floor : Math.min(this.quietestFloor, floor);
    }
    if (level >= this.settings.minLevel && level >= this.settings.floorRatio * this.noiseFloor()) {
      this.heardMs += step;
    }
    return this.state();
  }

  noiseFloor(): number {
    if (this.quietestFloor !== null) return this.quietestFloor;
    return quantile(
      this.window.map((s) => s.level),
      this.settings.percentile,
    );
  }

  state(): SoundCheckState {
    return {
      passed: this.heardMs >= this.settings.passMs,
      progress: Math.min(1, this.heardMs / this.settings.passMs),
      loud: this.quietestFloor !== null && this.quietestFloor >= this.settings.loudLevel,
    };
  }
}
