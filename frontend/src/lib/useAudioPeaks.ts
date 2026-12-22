import { useEffect, useRef, useState } from "react";

/** Decode an audio file once and return per-bucket peak amplitudes (0..1).
 *  Used to render real waveforms for sample audio on the landing page. */
export function useAudioPeaks(url: string, buckets = 220) {
  const [peaks, setPeaks] = useState<number[] | null>(null);
  const [duration, setDuration] = useState(0);
  const ctxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(url);
        const buf = await res.arrayBuffer();
        ctxRef.current ??= new AudioContext();
        const audio = await ctxRef.current.decodeAudioData(buf);
        if (cancelled) return;
        const data = audio.getChannelData(0);
        const chunk = Math.max(1, Math.floor(data.length / buckets));
        const out: number[] = [];
        for (let i = 0; i < buckets; i++) {
          let max = 0;
          const start = i * chunk;
          const end = Math.min(data.length, start + chunk);
          for (let j = start; j < end; j += 16) {
            const v = Math.abs(data[j]);
            if (v > max) max = v;
          }
          out.push(max);
        }
        const peak = Math.max(...out, 0.01);
        setPeaks(out.map((v) => v / peak));
        setDuration(audio.duration);
      } catch {
        // decode failure — waveform simply won't render; playback still works
      }
    })();
    return () => {
      cancelled = true;
      void ctxRef.current?.close().catch(() => {});
      ctxRef.current = null;
    };
  }, [url, buckets]);

  return { peaks, duration };
}
