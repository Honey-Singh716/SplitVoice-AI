import { useCallback, useEffect, useRef, useState } from "react";
import {
  DEMO_RATE, SPEECH_URLS, SPEECH_STEMS, MUSIC_STEMS,
  synthMusicStem, encodeWav, bufferToMono, peaksFrom,
  type StemDef,
} from "../../lib/demoStudio";

type Mode = "speech" | "music";

interface Engine {
  ctx: AudioContext;
  buffers: AudioBuffer[];
  /** Float32 mono data per stem for WAV export */
  pcm: Float32Array[];
}

function fmtTime(s: number) {
  return `0:${String(Math.floor(s)).padStart(2, "0")}`;
}

/** Interactive sample studio — ported from the approved VoiceSplit-Landing
 *  reference. Speech stems are real bundled WAVs; music stems are synthesized.
 *  Everything is labeled a synthesized demonstration — no fake AI output. */
export default function DemoStudio() {
  const [mode, setMode] = useState<Mode>("speech");
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [muted, setMuted] = useState<boolean[]>([false, false]);
  const [solo, setSolo] = useState<number>(-1);
  const [levels, setLevels] = useState<number[]>([1, 1]);
  const [wavePaths, setWavePaths] = useState<string[]>([]);

  const engineRef = useRef<Engine | null>(null);
  const sourcesRef = useRef<{ node: AudioBufferSourceNode; gain: GainNode }[]>([]);
  const startRef = useRef(0);
  const offsetRef = useRef(0);
  const rafRef = useRef(0);
  const playingRef = useRef(false);

  const stems: StemDef[] = mode === "speech" ? SPEECH_STEMS : MUSIC_STEMS;

  const gainOf = useCallback(
    (i: number) => (!muted[i] && (solo < 0 || solo === i) ? levels[i] : 0),
    [muted, solo, levels],
  );

  const loadEngine = useCallback(async (m: Mode) => {
    const ctx = engineRef.current?.ctx ?? new AudioContext();
    engineRef.current = { ctx, buffers: [], pcm: [] };
    if (m === "speech") {
      const bufs = await Promise.all(
        SPEECH_URLS.map(async (u) => {
          const res = await fetch(u);
          return ctx.decodeAudioData(await res.arrayBuffer());
        }),
      );
      engineRef.current.buffers = bufs;
      engineRef.current.pcm = bufs.map(bufferToMono);
    } else {
      const bufs = MUSIC_STEMS.map((_, j) => {
        const data = synthMusicStem(j);
        const b = ctx.createBuffer(1, data.length, DEMO_RATE);
        b.copyToChannel(data, 0);
        return b;
      });
      engineRef.current.buffers = bufs;
      engineRef.current.pcm = bufs.map((b) => bufferToMono(b));
    }
    // waveform paths from decoded peaks
    const paths = engineRef.current.pcm.map((pcm) => {
      const peaks = peaksFrom(pcm, 420);
      let d = "";
      for (let j = 0; j < peaks.length; j++) {
        const h = 1 + Math.min(26, 42 * Math.sqrt(peaks[j]));
        d += `M${j} ${(29 - h).toFixed(1)}v${(h * 2).toFixed(1)}`;
      }
      return d;
    });
    setWavePaths(paths);
    setReady(true);
  }, []);

  useEffect(() => {
    setReady(false);
    setPlaying(false);
    setElapsed(0);
    offsetRef.current = 0;
    setMuted(stems.map(() => false));
    setLevels(stems.map(() => 1));
    setSolo(-1);
    void loadEngine(mode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const stopSources = useCallback(() => {
    sourcesRef.current.forEach(({ node, gain }) => {
      try { node.stop(); } catch { /* already stopped */ }
      node.disconnect(); gain.disconnect();
    });
    sourcesRef.current = [];
  }, []);

  const tick = useCallback(() => {
    if (!playingRef.current) return;
    const el = engineRef.current!.ctx.currentTime - startRef.current;
    if (el >= 8) {
      pauseRef.current();
      offsetRef.current = 0;
      setElapsed(0);
      return;
    }
    setElapsed(Math.max(0, el));
    rafRef.current = requestAnimationFrame(tick);
  }, []);

  const pauseRef = useRef<() => void>(() => {});

  const pause = useCallback(() => {
    if (!playingRef.current) return;
    const el = engineRef.current!.ctx.currentTime - startRef.current;
    offsetRef.current = Math.max(0, el);
    playingRef.current = false;
    setPlaying(false);
    setElapsed(offsetRef.current);
    cancelAnimationFrame(rafRef.current);
    stopSources();
  }, [stopSources]);
  pauseRef.current = pause;

  const play = useCallback(() => {
    const eng = engineRef.current;
    if (!eng || !ready) return;
    void eng.ctx.resume();
    if (offsetRef.current >= 8) offsetRef.current = 0;
    stopSources();
    const when = eng.ctx.currentTime + 0.025;
    startRef.current = when - offsetRef.current;
    sourcesRef.current = eng.buffers.map((b, i) => {
      const node = eng.ctx.createBufferSource();
      const gain = eng.ctx.createGain();
      node.buffer = b;
      gain.gain.value = gainOf(i);
      node.connect(gain).connect(eng.ctx.destination);
      node.start(when, offsetRef.current);
      return { node, gain };
    });
    playingRef.current = true;
    setPlaying(true);
    rafRef.current = requestAnimationFrame(tick);
  }, [gainOf, ready, stopSources, tick]);

  // live gain updates while playing
  useEffect(() => {
    sourcesRef.current.forEach(({ gain }, i) => {
      gain.gain.setTargetAtTime(gainOf(i), engineRef.current?.ctx.currentTime ?? 0, 0.008);
    });
  }, [gainOf]);

  const seek = useCallback(
    (t: number) => {
      const was = playingRef.current;
      pause();
      offsetRef.current = Math.min(8, Math.max(0, t));
      setElapsed(offsetRef.current);
      if (was) play();
    },
    [pause, play],
  );

  const downloadMix = useCallback(() => {
    const eng = engineRef.current;
    if (!eng) return;
    const n = Math.min(...eng.pcm.map((p) => p.length));
    const mix = new Float32Array(n);
    eng.pcm.forEach((pcm, i) => {
      const g = gainOf(i);
      if (g === 0) return;
      for (let k = 0; k < n; k++) mix[k] += (pcm[k] ?? 0) * g;
    });
    const blob = encodeWav(mix);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `VoiceSplit-${mode === "music" ? "Music" : "Speech"}-mix.wav`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }, [gainOf, mode]);

  useEffect(() => () => {
    cancelAnimationFrame(rafRef.current);
    stopSources();
    void engineRef.current?.ctx.close().catch(() => {});
  }, [stopSources]);

  const toggleMute = (i: number) => {
    if (solo === i) setSolo(-1);
    setMuted((m) => m.map((v, j) => (j === i ? !v : v)));
  };
  const toggleSolo = (i: number) => {
    setSolo((s) => (s === i ? -1 : i));
    setMuted((m) => m.map(() => false));
  };

  const resetMix = () => {
    setMuted(stems.map(() => false));
    setLevels(stems.map(() => 1));
    setSolo(-1);
  };

  return (
    <section id="demo" className="scroll-mt-20 py-16 lg:py-20">
      <div className="mx-auto w-[min(89%,1280px)]">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#61f6b7]">Interactive demo</p>
            <h2 className="mt-2 text-[clamp(28px,3vw,44px)] font-bold leading-[1.05] tracking-[-0.04em]">
              Hear the difference.
            </h2>
            <p className="mt-2 text-[15px] text-[#a7b9b1]">
              Press play, then solo a track to hear it on its own. Runs entirely in your browser — your own uploads are processed server-side.
            </p>
          </div>
          <div className="flex rounded-[14px] border border-[#20352e] bg-[#0d1915] p-1">
            {(["speech", "music"] as Mode[]).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                aria-pressed={mode === m}
                className={`rounded-[10px] px-5 py-2 text-sm font-semibold transition ${
                  mode === m ? "bg-[#193e30] text-[#61f6b7]" : "text-[#a7b9b1] hover:text-white"
                }`}
              >
                {m === "speech" ? "Speech" : "Music"}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-hidden rounded-[20px] border border-[#20352e] bg-[#0c1814] shadow-[0_20px_60px_#0002]">
          {/* transport toolbar */}
          <div className="flex items-center gap-4 border-b border-[#20352e] px-6 py-4">
            <button
              onClick={() => (playing ? pause() : play())}
              disabled={!ready}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#61f6b7] text-lg text-[#062017] transition hover:brightness-110 disabled:opacity-40"
              aria-label={playing ? "Pause sample" : "Play sample"}
            >
              {playing ? "Ⅱ" : "▶"}
            </button>
            <span className="w-10 font-mono text-[13px] text-[#c3d7ce]">{fmtTime(elapsed)}</span>
            <input
              type="range" min={0} max={8} step={0.01}
              value={Math.min(8, elapsed)}
              onChange={(e) => seek(parseFloat(e.target.value))}
              className="h-1 min-w-0 flex-1 cursor-pointer accent-[#61f6b7]"
              aria-label="Playback position"
            />
            <span className="w-10 text-right font-mono text-[13px] text-[#c3d7ce]">0:08</span>
            <button
              onClick={resetMix}
              className="rounded-lg border border-[#30463e] bg-[#14231d] px-3 py-1.5 text-[13px] text-[#c3d7ce] transition hover:text-white"
            >
              Original mix
            </button>
          </div>

          {/* lanes */}
          <div>
            {stems.map((stem, i) => {
              const isMuted = muted[i] || (solo >= 0 && solo !== i);
              const d = wavePaths[i];
              return (
                <div key={stem.id}
                  className={`flex items-center gap-4 border-b border-[#20352e] px-6 py-4 last:border-0 transition-opacity sm:gap-5 ${isMuted ? "opacity-40" : ""}`}>
                  <span className="w-24 shrink-0 truncate text-[15px] font-semibold" style={{ color: stem.color }}>
                    {stem.label}
                  </span>
                  <div
                    className="relative h-[58px] min-w-0 flex-1 cursor-pointer"
                    onClick={(e) => {
                      const r = e.currentTarget.getBoundingClientRect();
                      seek(8 * ((e.clientX - r.left) / r.width));
                    }}
                    role="slider" aria-label={`${stem.label} waveform — click to seek`}
                    aria-valuemin={0} aria-valuemax={8} aria-valuenow={Math.round(elapsed)}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowRight") seek(Math.min(8, elapsed + 1));
                      if (e.key === "ArrowLeft") seek(Math.max(0, elapsed - 1));
                    }}
                  >
                    {d ? (
                      <svg viewBox="0 0 420 58" preserveAspectRatio="none" className="h-full w-full">
                        <path d={d} fill="none" stroke={stem.color} strokeWidth="0.66" opacity="0.85" />
                      </svg>
                    ) : (
                      <div className="h-full animate-pulse rounded bg-[#14231d]" />
                    )}
                    <div
                      className="pointer-events-none absolute inset-y-0 w-px bg-white"
                      style={{ left: `${(elapsed / 8) * 100}%` }}
                    />
                  </div>
                  <button
                    onClick={() => toggleMute(i)}
                    aria-pressed={muted[i]}
                    aria-label={`Mute ${stem.label}`}
                    className={`rounded-lg border px-2.5 py-1.5 text-[13px] font-semibold transition ${
                      muted[i] ? "border-red-500/50 bg-red-500/10 text-red-300" : "border-[#30463e] bg-[#14231d] text-[#c3d7ce] hover:text-white"
                    }`}
                  >
                    M
                  </button>
                  <button
                    onClick={() => toggleSolo(i)}
                    aria-pressed={solo === i}
                    aria-label={`Solo ${stem.label}`}
                    className={`rounded-lg border px-2.5 py-1.5 text-[13px] font-semibold transition ${
                      solo === i ? "border-[#61f6b7]/60 bg-[#61f6b7]/15 text-[#61f6b7]" : "border-[#30463e] bg-[#14231d] text-[#c3d7ce] hover:text-white"
                    }`}
                  >
                    S
                  </button>
                  <input
                    type="range" min={0} max={1} step={0.01}
                    value={levels[i]}
                    onChange={(e) => setLevels((l) => l.map((v, j) => (j === i ? parseFloat(e.target.value) : v)))}
                    className="w-16 cursor-pointer accent-[#61f6b7] sm:w-20"
                    aria-label={`${stem.label} volume`}
                  />
                </div>
              );
            })}
          </div>

          {/* bottom toolbar */}
          <div className="flex items-center justify-between gap-3 border-t border-[#20352e] bg-[#0c1814] px-6 py-3">
            <small className="text-[13px] text-[#a7b9b1]">
              {mode === "speech"
                ? "Prepared two-speaker sample · synthesized voices"
                : "Synthesized instruments · prepared sample"}
            </small>
            <button
              onClick={downloadMix}
              className="ml-auto rounded-lg px-3 py-1.5 text-[14px] font-semibold text-[#61f6b7] transition hover:brightness-125"
            >
              Download mix ↓
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
