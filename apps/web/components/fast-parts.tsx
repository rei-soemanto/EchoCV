"use client";

import { useEffect, useRef, useState } from "react";

import { TimecodeTape } from "@/components/report-parts";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { isFresh, loadAnswerMedia, loadPlayable, type AnswerMedia } from "@/lib/report/playback";
import type { FastestWindow } from "@/lib/report/view";

export type FastPartsCopy = {
  title: string;
  note: string;
  wpm: (n: number) => string;
  tooFast: string;
  play: string;
  stop: string;
  loading: string;
  gone: string;
  error: string;
  until: (date: string) => string;
  localVideo: string;
  soundOnly: string;
  dateLocale: string;
};

type Player = HTMLAudioElement | HTMLVideoElement;

function seek(element: Player, seconds: number): Promise<void> {
  if (element.readyState >= HTMLMediaElement.HAVE_METADATA) {
    element.currentTime = seconds;
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    element.addEventListener(
      "loadedmetadata",
      () => {
        element.currentTime = seconds;
        resolve();
      },
      { once: true },
    );
    element.addEventListener("error", () => reject(new Error("media error")), { once: true });
  });
}

export function FastParts({
  sessionId,
  answerIndex,
  durationMs,
  stretches,
  issues,
  scale,
  timecode,
  copy,
}: {
  sessionId: string;
  answerIndex: number;
  durationMs: number;
  stretches: FastestWindow[];
  issues: number[];
  scale: string[];
  timecode: (ms: number) => string;
  copy: FastPartsCopy;
}) {
  const [media, setMedia] = useState<AnswerMedia | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);
  const [loading, setLoading] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [playhead, setPlayhead] = useState<number | undefined>(undefined);
  const element = useRef<Player | null>(null);
  const holder = useRef<HTMLDivElement>(null);
  const stopAt = useRef<number>(0);
  const localUrl = useRef<string | null>(null);

  useEffect(
    () => () => {
      element.current?.pause();
      element.current?.remove();
      if (localUrl.current) URL.revokeObjectURL(localUrl.current);
    },
    [],
  );

  const keep = (next: AnswerMedia) => {
    if (localUrl.current) URL.revokeObjectURL(localUrl.current);
    localUrl.current = next.ok && next.local ? next.url : null;
    setMedia(next);
    return next;
  };

  const stop = () => {
    element.current?.pause();
    setPlaying(null);
    setPlayhead(undefined);
  };

  const ensurePlayer = (kind: "audio" | "video", url: string): Player => {
    if (!element.current || element.current.tagName.toLowerCase() !== kind) {
      element.current?.remove();
      const player = document.createElement(kind);
      player.preload = "metadata";
      if (player instanceof HTMLVideoElement) {
        player.playsInline = true;
        player.className = "w-full max-w-md rounded-lg bg-surface-sunken";
        holder.current?.append(player);
      }
      player.addEventListener("timeupdate", () => {
        const ms = player.currentTime * 1000;
        setPlayhead(Math.min(1, ms / Math.max(1, durationMs)));
        if (ms >= stopAt.current) {
          player.pause();
          setPlaying(null);
          setPlayhead(undefined);
        }
      });
      element.current = player;
    }
    if (element.current.src !== url) element.current.src = url;
    return element.current;
  };

  const start = async (source: AnswerMedia, index: number): Promise<boolean> => {
    if (!source.ok) return false;
    const stretch = stretches[index];
    try {
      const player = ensurePlayer(source.kind, source.url);
      stopAt.current = stretch.endMs;
      await seek(player, stretch.startMs / 1000);
      await player.play();
      setPlaying(index);
      return true;
    } catch {
      return false;
    }
  };

  const play = async (index: number) => {
    if (playing === index) return stop();
    stop();
    setFailed(false);
    let current = media;
    if (!isFresh(current)) {
      setLoading(index);
      current = keep(await loadPlayable(sessionId, answerIndex));
      setLoading(null);
    }
    if (await start(current, index)) return;
    if (current.ok && current.local) {
      setLoading(index);
      const server = keep(await loadAnswerMedia(sessionId, answerIndex));
      setLoading(null);
      if (await start(server, index)) return;
      current = server;
    }
    setPlaying(null);
    if (current.ok || current.reason === "error") setFailed(true);
  };

  const gone = media !== null && !media.ok && media.reason === "gone";
  const until =
    media && media.ok && media.availableUntil
      ? new Intl.DateTimeFormat(copy.dateLocale, { day: "numeric", month: "long", timeZone: "Asia/Jakarta" }).format(
          new Date(media.availableUntil),
        )
      : null;

  return (
    <div className="flex flex-col gap-3">
      <TimecodeTape
        issues={issues}
        scale={scale}
        playhead={playhead}
        spans={stretches.map((s) => ({ start: s.startMs / durationMs, end: s.endMs / durationMs }))}
      />
      <div className="flex flex-col gap-2 border-l-2 border-border-strong pl-4">
        <p className="text-body-sm font-semibold">{copy.title}</p>
        <p className="text-body-sm text-ink-secondary">{copy.note}</p>
        <div ref={holder} />
        <ul className="flex flex-col">
          {stretches.map((stretch, i) => (
            <li key={stretch.startMs} className="flex flex-wrap items-start gap-3 border-b border-border-default py-3 last:border-b-0">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="text-body-sm flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[13px]">
                    {timecode(stretch.startMs)}–{timecode(stretch.endMs)}
                  </span>
                  <span>{copy.wpm(stretch.wordsPerMinute)}</span>
                  <Badge tone="warning">{copy.tooFast}</Badge>
                </p>
                <p className="text-body-sm text-ink-secondary">&ldquo;{stretch.text}&rdquo;</p>
              </div>
              {!gone && (
                <button
                  type="button"
                  onClick={() => void play(i)}
                  disabled={loading !== null}
                  aria-pressed={playing === i}
                  className={buttonVariants({ variant: "outline" })}
                >
                  {loading === i ? copy.loading : playing === i ? copy.stop : copy.play}
                </button>
              )}
            </li>
          ))}
        </ul>
        {gone && <p className="text-body-sm text-ink-secondary">{copy.gone}</p>}
        {failed && (
          <p role="alert" className="text-body-sm text-ink-danger">
            {copy.error}
          </p>
        )}
        {until && (
          <p className="text-caption text-ink-secondary">
            {copy.until(until)}
            {media?.ok && media.local && ` ${copy.localVideo}`}
          </p>
        )}
        {media?.ok && media.kind === "audio" && <p className="text-caption text-ink-secondary">{copy.soundOnly}</p>}
      </div>
    </div>
  );
}
