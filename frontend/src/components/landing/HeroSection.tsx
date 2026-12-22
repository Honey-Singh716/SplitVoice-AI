import { Link } from "react-router-dom";
import { ArrowRight, Play, Pause } from "lucide-react";
import { useEffect, useState } from "react";
import Waveform from "./Waveform";
import SignalCanvas from "./SignalCanvas";
import { useAuth } from "../../lib/auth";

const SPEAKERS = [
  { label: "Speaker 01", color: "#4ecb8a", seed: 3 },
  { label: "Speaker 02", color: "#d8b46a", seed: 7 },
];

/** Hero product visualization — stylized UI preview of the track workspace.
 *  Waveforms are synthetic illustrations of the interface, not AI output. */
function HeroVisual() {
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!playing) return;
    const start = performance.now();
    const dur = 9000;
    let raf = 0;
    const loop = (t: number) => {
      const p = ((t - start) / dur) % 1;
      setProgress(p);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  return (
    <div className="card overflow-hidden p-5 shadow-2xl shadow-black/40">
      {/* window chrome */}
      <div className="mb-4 flex items-center justify-between border-b border-ink-700 pb-3">
        <div className="flex items-center gap-1.5" aria-hidden>
          <span className="h-2.5 w-2.5 rounded-full bg-ink-600" />
          <span className="h-2.5 w-2.5 rounded-full bg-ink-600" />
          <span className="h-2.5 w-2.5 rounded-full bg-ink-600" />
        </div>
        <span className="font-mono text-2xs text-mist-500">interview-take03.wav</span>
        <button
          onClick={() => setPlaying((p) => !p)}
          className="rounded-md p-1 text-mist-400 hover:bg-ink-800 hover:text-mist-100"
          aria-label={playing ? "Pause preview animation" : "Play preview animation"}
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* original */}
      <div className="mb-1 flex items-center justify-between text-2xs">
        <span className="font-medium text-mist-300">Original mix</span>
        <span className="text-mist-500">stereo · 48 kHz</span>
      </div>
      <Waveform seed={11} bars={96} color="#5b6660" height={44} playing={playing} progress={progress} />

      {/* separator */}
      <div className="my-4 flex items-center gap-3" aria-hidden>
        <div className="h-px flex-1 bg-ink-700" />
        <span className="rounded-full border border-accent-700/50 bg-accent-500/10 px-3 py-1 text-2xs font-medium text-accent-300">
          AI separation
        </span>
        <div className="h-px flex-1 bg-ink-700" />
      </div>

      {/* separated tracks */}
      <div className="space-y-3">
        {SPEAKERS.map((s) => (
          <div key={s.label} className="rounded-xl border border-ink-700 bg-ink-850/60 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-medium text-mist-200">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
                {s.label}
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-2xs text-mist-500">solo</span>
                <span className="h-3.5 w-7 rounded-full bg-accent-500/80" />
              </div>
            </div>
            <Waveform seed={s.seed} bars={96} color={s.color} height={36} playing={playing} progress={progress} />
          </div>
        ))}
      </div>

      {/* transport */}
      <div className="mt-4">
        <div className="relative h-1 overflow-hidden rounded-full bg-ink-700">
          <div
            className="absolute inset-y-0 left-0 bg-accent-500"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
        <div className="mt-2 flex justify-between font-mono text-2xs text-mist-500">
          <span>0:00</span><span>3:42</span>
        </div>
      </div>
      <p className="mt-3 text-center text-2xs text-mist-500">
        Interface preview — synthetic waveform illustration, not processed audio.
      </p>
    </div>
  );
}

export default function HeroSection() {
  const { session } = useAuth();
  return (
    <section className="relative overflow-hidden">
      {/* subtle background grid */}
      <div className="pointer-events-none absolute inset-0 opacity-60" aria-hidden>
        <SignalCanvas />
      </div>
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.15]"
        style={{
          backgroundImage:
            "linear-gradient(#2a302c 1px, transparent 1px), linear-gradient(90deg, #2a302c 1px, transparent 1px)",
          backgroundSize: "56px 56px",
          maskImage: "radial-gradient(ellipse 80% 60% at 50% 0%, black, transparent)",
          WebkitMaskImage: "radial-gradient(ellipse 80% 60% at 50% 0%, black, transparent)",
        }}
        aria-hidden
      />
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-16 sm:px-6 lg:grid-cols-2 lg:pb-28 lg:pt-24">
        <div>
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-ink-600 bg-ink-900 px-3 py-1 text-2xs font-medium text-mist-300">
            <span className="h-1.5 w-1.5 rounded-full bg-accent-400" />
            AI audio source separation
          </p>
          <h1 className="text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
            Every Voice Deserves{" "}
            <span className="text-accent-400">To Be Heard.</span>
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-7 text-mist-300">
            Separate overlapping voices and music with AI-powered audio
            processing. Turn complicated recordings into clearer, individual
            speaker tracks and stems.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to={session ? "/dashboard" : "/register"}
              className="btn-primary px-6 py-3 text-base"
            >
              Start Separating Audio <ArrowRight className="h-4 w-4" />
            </Link>
            <a href="#technology" className="btn-secondary px-6 py-3 text-base">
              Explore the Technology
            </a>
          </div>
          <dl className="mt-10 grid max-w-md grid-cols-3 gap-6 border-t border-ink-800 pt-6">
            {[
              ["2+", "speaker tracks"],
              ["Cloud", "CPU inference"],
              ["₹0", "cloud compute"],
            ].map(([v, l]) => (
              <div key={l}>
                <dt className="text-2xl font-bold text-mist-100">{v}</dt>
                <dd className="mt-1 text-2xs text-mist-500">{l}</dd>
              </div>
            ))}
          </dl>
        </div>
        <HeroVisual />
      </div>
    </section>
  );
}
