import { useMemo } from "react";

interface Props {
  /** deterministic pseudo-random bars, stable across renders */
  seed?: number;
  bars?: number;
  color?: string;
  height?: number;
  /** when true, bars animate (playback visualization) */
  playing?: boolean;
  /** 0..1 progress — dims bars after playhead position */
  progress?: number | null;
  className?: string;
  label?: string;
}

function barHeight(i: number, seed: number, bars: number) {
  // layered sines → organic waveform envelope
  const t = i / bars;
  const env = Math.sin(t * Math.PI); // fade at edges
  const v =
    0.35 +
    0.3 * Math.abs(Math.sin(i * 0.9 + seed)) +
    0.2 * Math.abs(Math.sin(i * 0.37 + seed * 2.1)) +
    0.15 * Math.abs(Math.sin(i * 1.7 + seed * 0.7));
  return Math.max(0.08, Math.min(1, v * (0.4 + 0.6 * env)));
}

/** SVG waveform built from real geometry — used for product previews.
 *  When `playing`, bars animate like a live signal. This is a visualization,
 *  not processed audio — callers must label demos accordingly. */
export default function Waveform({
  seed = 1, bars = 72, color = "#4ecb8a", height = 56,
  playing = false, progress = null, className = "", label,
}: Props) {
  const heights = useMemo(
    () => Array.from({ length: bars }, (_, i) => barHeight(i, seed, bars)),
    [bars, seed],
  );

  return (
    <div
      className={`flex w-full items-center gap-[2px] ${className}`}
      style={{ height }}
      role="img"
      aria-label={label ?? "Audio waveform visualization"}
    >
      {heights.map((h, i) => {
        const dimmed = progress != null && i / bars > progress;
        return (
          <div
            key={i}
            className={`w-full rounded-full ${playing ? "wave-bar" : ""}`}
            style={{
              height: `${h * 100}%`,
              backgroundColor: color,
              opacity: dimmed ? 0.25 : playing ? 0.95 : 0.7,
              animationDelay: `${(i % 12) * 90}ms`,
              animationDuration: `${900 + (i % 5) * 120}ms`,
            }}
          />
        );
      })}
    </div>
  );
}
