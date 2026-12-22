import type { CSSProperties, ReactNode } from "react";

/** Shared helpers for the reference-faithful landing port. */

export const MINT = "#61f6b7";
export const PALETTE = [MINT, "#79b7ff", "#bd9aff", "#ffc177"];

export function VsPath({ d, c, w = 1, a = 1, extra }: {
  d: string; c: string; w?: number; a?: number; extra?: ReactNode;
}) {
  return (
    <path d={d} fill="none" stroke={c} strokeLinecap="round" strokeLinejoin="round"
      strokeWidth={w} opacity={a}>{extra}</path>
  );
}

/** Equalizer-style bar cluster — ported from reference bars(). */
export function VsBars({ x, y, w, n, h, c, k = 0 }: {
  x: number; y: number; w: number; n: number; h: number; c: string; k?: number;
}) {
  const sin = Math.sin;
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const u = i / n;
        const v = 2 + h * Math.pow(sin(u * Math.PI), 0.55) *
          (0.32 + 0.68 * Math.abs(sin(i * 14 + k))) *
          (0.36 + 0.64 * Math.abs(sin(u * 7 + k)));
        return (
          <rect key={i} rx="2"
            x={x + (i * w) / n} y={y - v}
            width={(w / n) * 0.62} height={v * 2}
            fill={c} className="vs-bar"
            style={{ "--lag": `-${(i * 0.31 + k)}s` } as CSSProperties}
          />
        );
      })}
    </>
  );
}

/** Animated signal path — ported from reference ray(). */
export function VsRay({ d, c, delay = 0 }: {
  d: string; c: string; delay?: number;
}) {
  return (
    <>
      <VsPath d={d} c={c} w={6} a={0.08} />
      <VsPath d={d} c={c} w={1.45} a={0.88} />
      <VsPath d={d} c={c} w={3.5} a={1}
        extra={<animate attributeName="stroke-dashoffset" values="12;-102" dur="4s" begin={`${delay}s`} repeatCount="indefinite" />} />
    </>
  );
}

/** Decorative waveform band used at hero bottom and final CTA. */
export function WaveBand({ className = "" }: { className?: string }) {
  const paths = Array.from({ length: 38 }, (_, i) =>
    `M-30 ${45 + i * 2} C220 ${270 - i * 5} 320 ${25 + i * 4} 565 119 S845 ${55 + i * 5} 1040 118 S1310 ${180 - i * 5} 1500 ${16 + i * 2}`,
  );
  return (
    <svg className={className} viewBox="0 0 1440 160" preserveAspectRatio="none" aria-hidden="true">
      {paths.map((d, i) => (
        <VsPath key={i} d={d} c={MINT} w={0.95} a={i % 10 ? 0.08 : 0.33} />
      ))}
    </svg>
  );
}
