import { useEffect, useRef } from "react";

interface Props {
  url: string;
  height?: number;
  color?: string;
}

/** WaveSurfer.js waveform, lazy-loaded so it stays out of the main bundle. */
export default function TrackWaveform({ url, height = 64, color = "#2fbf74" }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const wsRef = useRef<{ destroy: () => void } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const WaveSurfer = (await import("wavesurfer.js")).default;
      if (cancelled || !ref.current) return;
      const ws = WaveSurfer.create({
        container: ref.current,
        url,
        height,
        waveColor: "#3a423d",
        progressColor: color,
        cursorColor: "#9aa69e",
        barWidth: 2,
        barGap: 1,
        barRadius: 2,
        normalize: true,
      });
      wsRef.current = ws;
    })();
    return () => {
      cancelled = true;
      wsRef.current?.destroy();
      wsRef.current = null;
    };
  }, [url, height, color]);

  return <div ref={ref} className="w-full" aria-label="Audio waveform" />;
}
