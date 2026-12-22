interface Props {
  peaks: number[];
  color: string;
  height?: number;
  /** playback progress 0..1 — dims bars past the playhead */
  progress?: number;
  playing?: boolean;
}

/** Renders real decoded peak data as a waveform. Bars before `progress`
 *  are full colour; the rest are dimmed. Falls back gracefully to nothing
 *  if peaks haven't loaded. */
export default function PeaksWaveform({ peaks, color, height = 40, progress = 0, playing = false }: Props) {
  if (!peaks?.length) {
    return <div style={{ height }} className="w-full animate-pulse rounded bg-ink-800" />;
  }
  return (
    <div className="relative w-full overflow-hidden" style={{ height }} aria-hidden>
      <div className="flex h-full items-center gap-[2px]">
        {peaks.map((p, i) => {
          const played = i / peaks.length <= progress;
          const h = Math.max(8, p * height * 0.92);
          return (
            <div
              key={i}
              className="flex-1 rounded-full transition-opacity duration-150"
              style={{
                height: h,
                backgroundColor: color,
                opacity: playing || played ? (played ? 0.95 : 0.28) : 0.55,
              }}
            />
          );
        })}
      </div>
      {playing && progress > 0 && progress < 1 && (
        <div
          className="pointer-events-none absolute inset-y-0 w-px bg-white/80"
          style={{ left: `${progress * 100}%` }}
        />
      )}
    </div>
  );
}
