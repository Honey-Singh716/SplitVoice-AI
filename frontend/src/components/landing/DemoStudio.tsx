import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Pause, Play } from "lucide-react";
import Reveal from "./Reveal";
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

  return (
    <section id="demo" className="scroll-mt-20 py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Reveal>
          <div className="max-w-2xl">
            <p className="text-2xs font-semibold uppercase tracking-widest text-accent-400">
              Interactive demo
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Hear the separation before you commit.
            </h2>
            <p className="mt-4 text-mist-400">
              This sample studio runs entirely in your browser — real audio
              playback, mute, solo, volume and WAV export. Speech stems are a
              prepared two-speaker recording; music stems are synthesized to
              demonstrate the controls. Your own uploads are processed by the
              AI engine server-side.
            </p>
          </div>
        </Reveal>

        <Reveal delay={120}>
          <div className="card mt-10 overflow-hidden">
            {/* mode tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-700 bg-ink-850/60 px-5 py-3">
              <div className="flex rounded-lg border border-ink-700 bg-ink-900 p-1">
                {(["speech", "music"] as Mode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => setMode(m)}
                    aria-pressed={mode === m}
                    className={`rounded-md px-4 py-1.5 text-sm font-semibold transition ${
                      mode === m ? "bg-accent-500/15 text-accent-300" : "text-mist-400 hover:text-mist-200"
                    }`}
                  >
                    {m === "speech" ? "Speech" : "Music"}
                  </button>
                ))}
              </div>
              <span className="text-2xs text-mist-500">
                {mode === "speech" ? "Prepared two-speaker sample" : "Synthesized instruments · prepared sample"}
              </span>
            </div>

            {/* transport */}
            <div className="flex items-center gap-4 border-b border-ink-700 px-5 py-4">
              <button
                onClick={() => (playing ? pause() : play())}
                disabled={!ready}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent-400 text-ink-950 transition hover:bg-accent-300 disabled:opacity-40"
                aria-label={playing ? "Pause sample" : "Play sample"}
              >
                {playing ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
              </button>
              <span className="w-10 font-mono text-xs text-mist-300">{fmtTime(elapsed)}</span>
              <input
                type="range" min={0} max={8} step={0.01}
                value={Math.min(8, elapsed)}
                onChange={(e) => seek(parseFloat(e.target.value))}
                className="h-1 flex-1 cursor-pointer accent-accent-400"
                aria-label="Playback position"
              />
              <button
                onClick={downloadMix}
                className="btn-secondary flex items-center gap-2 px-3 py-2 text-xs"
              >
                <Download className="h-3.5 w-3.5" aria-hidden /> Download mix (WAV)
              </button>
            </div>

            {/* lanes */}
            <div className="divide-y divide-ink-800">
              {stems.map((stem, i) => {
                const isMuted = muted[i] || (solo >= 0 && solo !== i);
                const d = wavePaths[i];
                return (
                  <div key={stem.id} className={`flex items-center gap-4 px-5 py-3 transition-opacity sm:gap-5 ${isMuted ? "opacity-40" : ""}`}>
                    <span className="w-24 shrink-0 truncate text-sm font-semibold" style={{ color: stem.color }}>
                      {stem.label}
                    </span>
                    <div
                      className="relative h-14 min-w-0 flex-1 cursor-pointer"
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
                        <div className="h-full animate-pulse rounded bg-ink-800" />
                      )}
                      <div
                        className="pointer-events-none absolute inset-y-0 w-px bg-white/70"
                        style={{ left: `${(elapsed / 8) * 100}%` }}
                      />
                    </div>
                    <button
                      onClick={() => toggleMute(i)}
                      aria-pressed={muted[i]}
                      aria-label={`Mute ${stem.label}`}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-semibold transition ${
                        muted[i] ? "border-red-500/50 bg-red-500/10 text-red-300" : "border-ink-600 text-mist-300 hover:text-mist-100"
                      }`}
                    >
                      M
                    </button>
                    <button
                      onClick={() => toggleSolo(i)}
                      aria-pressed={solo === i}
                      aria-label={`Solo ${stem.label}`}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-semibold transition ${
                        solo === i ? "border-accent-500/60 bg-accent-500/15 text-accent-300" : "border-ink-600 text-mist-300 hover:text-mist-100"
                      }`}
                    >
                      S
                    </button>
                    <input
                      type="range" min={0} max={1} step={0.01}
                      value={levels[i]}
                      onChange={(e) => setLevels((l) => l.map((v, j) => (j === i ? parseFloat(e.target.value) : v)))}
                      className="hidden w-20 cursor-pointer accent-accent-400 sm:block"
                      aria-label={`${stem.label} volume`}
                    />
                  </div>
                );
              })}
            </div>

            <div className="border-t border-ink-700 bg-ink-850/40 px-5 py-3 text-2xs text-mist-500">
              {mode === "speech"
                ? "Speech stems: prepared two-speaker recording (synthesized voices)."
                : "Music stems: synthesized instruments for demonstration."}{" "}
              Mute, solo and volume affect both playback and the downloaded mix.
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
