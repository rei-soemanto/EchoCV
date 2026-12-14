import type { TimerCue } from "@/lib/practice/room";

const PITCH_HZ = 880;
const VOLUME = 0.12;
const SOFT_VOLUME = 0.06;
const TONE_SECONDS = 0.1;
const FADE_SECONDS = 0.01;
const DOUBLE_GAP_SECONDS = 0.08;
const STALE_MS = 300;

export type Beeper = { play: (cue: TimerCue, soft?: boolean) => void; close: () => void };

export function createBeeper(makeContext: () => AudioContext = () => new AudioContext()): Beeper {
  let context: AudioContext | null = null;
  let closed = false;

  const tone = (audio: AudioContext, start: number, volume: number) => {
    const stop = start + TONE_SECONDS;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + FADE_SECONDS);
    gain.gain.setValueAtTime(volume, stop - FADE_SECONDS);
    gain.gain.linearRampToValueAtTime(0, stop);
    const oscillator = audio.createOscillator();
    oscillator.type = "sine";
    oscillator.frequency.value = PITCH_HZ;
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(stop);
  };

  const sound = (audio: AudioContext, cue: TimerCue, soft: boolean) => {
    const volume = soft ? SOFT_VOLUME : VOLUME;
    tone(audio, audio.currentTime, volume);
    if (cue === "double") tone(audio, audio.currentTime + TONE_SECONDS + DOUBLE_GAP_SECONDS, volume);
  };

  return {
    play: (cue, soft = false) => {
      if (closed) return;
      try {
        const audio = (context ??= makeContext());
        if (audio.state === "running") return sound(audio, cue, soft);
        const asked = performance.now();
        audio
          .resume()
          .then(() => {
            if (!closed && performance.now() - asked < STALE_MS) sound(audio, cue, soft);
          })
          .catch(() => undefined);
      } catch {
        context = null;
      }
    },
    close: () => {
      closed = true;
      void context?.close().catch(() => undefined);
      context = null;
    },
  };
}
