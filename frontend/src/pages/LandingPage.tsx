import { Link } from "react-router-dom";
import {
  AudioLines, ArrowRight, Mic2, Music2, ShieldCheck, Waves, Zap,
} from "lucide-react";
import { useAuth } from "../lib/auth";
import { Badge } from "../components/ui/Feedback";

/** Product preview mock — clearly a UI preview, NOT a claim of processed output. */
function PreviewCard() {
  return (
    <div className="card w-full max-w-lg p-5" aria-label="Product interface preview">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-sm font-medium text-mist-300">mix-conversation.wav</span>
        <span className="rounded-full border border-accent-700/50 bg-accent-500/10 px-2 py-0.5 text-2xs text-accent-300">
          speech · 2 speakers
        </span>
      </div>
      {/* stylized waveform — decorative preview of the workspace */}
      <div className="space-y-3" aria-hidden>
        {[0.9, 0.6, 0.75].map((h, i) => (
          <div key={i} className="flex items-center gap-3">
            <div className="h-2 w-2 rounded-full bg-accent-500" />
            <div className="flex h-10 flex-1 items-center gap-[3px] overflow-hidden rounded bg-ink-800 px-2">
              {Array.from({ length: 48 }).map((_, j) => (
                <div
                  key={j}
                  className="w-[3px] rounded-full bg-accent-500/60"
                  style={{ height: `${8 + Math.abs(Math.sin(j * 1.7 + i * 2)) * h * 28}px` }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 text-2xs text-mist-500">
        Preview of the track workspace — waveforms, mute/solo and export.
      </p>
    </div>
  );
}

export default function LandingPage() {
  const { session } = useAuth();
  return (
    <div className="min-h-screen bg-ink-950">
      {/* Nav */}
      <header className="border-b border-ink-800">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4" aria-label="Main">
          <Link to="/" className="flex items-center gap-2 font-semibold">
            <AudioLines className="h-5 w-5 text-accent-400" aria-hidden />
            VoiceSplit AI
          </Link>
          <div className="flex items-center gap-2">
            <Link to="/features" className="btn-ghost hidden sm:inline-flex">Features</Link>
            <Link to="/how-it-works" className="btn-ghost hidden sm:inline-flex">How it works</Link>
            <Link to="/pricing" className="btn-ghost hidden sm:inline-flex">Pricing</Link>
            {session ? (
              <Link to="/dashboard" className="btn-primary">Dashboard</Link>
            ) : (
              <>
                <Link to="/login" className="btn-ghost">Sign in</Link>
                <Link to="/register" className="btn-primary">Get started</Link>
              </>
            )}
          </div>
        </nav>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 lg:grid-cols-2 lg:py-24">
        <div>
          <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
            Separate the voices.
            <span className="block text-accent-400">Hear every layer.</span>
          </h1>
          <p className="mt-5 max-w-lg text-lg text-mist-300">
            Extract overlapping voices into individual audio tracks with
            AI-powered source separation — for podcasts, interviews, meetings
            and music.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to={session ? "/dashboard" : "/register"} className="btn-primary px-6 py-3 text-base">
              Try VoiceSplit <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link to="/how-it-works" className="btn-secondary px-6 py-3 text-base">
              How it works
            </Link>
          </div>
          <p className="mt-4 text-sm text-mist-500">
            Runs on your own machine — your audio never leaves your control.
          </p>
        </div>
        <PreviewCard />
      </section>

      {/* Capabilities */}
      <section className="border-t border-ink-800 bg-ink-900/50">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h2 className="text-2xl font-bold">Two real capabilities, clearly labeled</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <div className="card p-6">
              <Mic2 className="h-6 w-6 text-accent-400" aria-hidden />
              <h3 className="mt-3 font-semibold">Speech separation</h3>
              <p className="mt-2 text-sm text-mist-400">
                Multiple people talking over each other → individual voice
                tracks, time-aligned to the original.
              </p>
              <span className="mt-4 inline-block"><Badge tone="green">Core</Badge></span>
            </div>
            <div className="card p-6">
              <Music2 className="h-6 w-6 text-accent-400" aria-hidden />
              <h3 className="mt-3 font-semibold">Singer separation</h3>
              <p className="mt-2 text-sm text-mist-400">
                Vocal stems and per-singer isolation where the model supports it.
                Experimental — capability is shown honestly per model.
              </p>
              <span className="mt-4 inline-block"><Badge tone="amber">Experimental</Badge></span>
            </div>
          </div>
        </div>
      </section>

      {/* Trust strip */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="grid gap-6 sm:grid-cols-3">
          {[
            { icon: <ShieldCheck className="h-5 w-5" />, t: "Private by design", d: "Audio processed by a worker on your machine; storage uses private buckets with expiring links." },
            { icon: <Waves className="h-5 w-5" />, t: "Real separation", d: "Actual isolated waveforms — not diarization timestamps or fake stems." },
            { icon: <Zap className="h-5 w-5" />, t: "Zero-cost stack", d: "Runs on free-tier services and your own CPU. No GPU required." },
          ].map((f) => (
            <div key={f.t} className="flex gap-3">
              <div className="mt-0.5 text-accent-400">{f.icon}</div>
              <div>
                <h3 className="text-sm font-semibold">{f.t}</h3>
                <p className="mt-1 text-sm text-mist-400">{f.d}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-ink-800">
        <div className="mx-auto max-w-6xl px-4 py-16 text-center">
          <h2 className="text-2xl font-bold">Ready to hear every voice?</h2>
          <p className="mt-2 text-mist-400">Free to start. Your first separation takes minutes.</p>
          <Link to={session ? "/dashboard" : "/register"} className="btn-primary mt-6 px-6 py-3">
            Try VoiceSplit
          </Link>
        </div>
      </section>

      <footer className="border-t border-ink-800 py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-sm text-mist-500">
          <span>© {new Date().getFullYear()} VoiceSplit AI</span>
          <div className="flex gap-5">
            <Link to="/features" className="hover:text-mist-300">Features</Link>
            <Link to="/pricing" className="hover:text-mist-300">Pricing</Link>
            <Link to="/privacy" className="hover:text-mist-300">Privacy</Link>
            <Link to="/terms" className="hover:text-mist-300">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
