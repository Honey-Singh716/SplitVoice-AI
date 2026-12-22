import { Link } from "react-router-dom";
import { ArrowRight, PlayCircle } from "lucide-react";
import Reveal from "./Reveal";
import VoiceSplitDiagram from "./VoiceSplitDiagram";
import SignalCanvas from "./SignalCanvas";
import { useAuth } from "../../lib/auth";

export default function HeroSection() {
  const { session } = useAuth();
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 opacity-50" aria-hidden>
        <SignalCanvas />
      </div>
      <div className="relative mx-auto max-w-7xl px-4 pb-20 pt-20 sm:px-6 lg:pb-28 lg:pt-28">
        <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.15fr]">
          <Reveal>
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-accent-500/30 bg-accent-500/10 px-3 py-1 text-2xs font-medium text-accent-300">
              <span className="h-1.5 w-1.5 rounded-full bg-accent-400" />
              AI audio source separation
            </p>
            <h1 className="text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl lg:text-[4.2rem]">
              Every Sound
              <br />
              Has a <span className="text-accent-400">Story.</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-7 text-mist-300">
              Separate voices, isolate vocals and explore every layer of your
              audio with AI. Upload a recording — our servers do the heavy work.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to={session ? "/dashboard" : "/register"}
                className="btn-primary px-6 py-3 text-base"
              >
                Start Separating Audio <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#technology" className="btn-secondary px-6 py-3 text-base">
                <PlayCircle className="h-4 w-4" /> Explore the Technology
              </a>
            </div>
            <dl className="mt-10 grid max-w-md grid-cols-3 gap-6 border-t border-ink-800 pt-6">
              {[
                ["4", "music stems"],
                ["2", "speaker tracks"],
                ["Cloud", "hosted inference"],
              ].map(([v, l]) => (
                <div key={l}>
                  <dt className="text-2xl font-bold text-mist-100">{v}</dt>
                  <dd className="mt-1 text-2xs text-mist-500">{l}</dd>
                </div>
              ))}
            </dl>
          </Reveal>

          <Reveal delay={120} className="relative">
            <div className="card relative overflow-hidden p-4 sm:p-5">
              <div className="mb-2 flex items-center justify-between px-1">
                <span className="text-2xs font-semibold uppercase tracking-[0.18em] text-mist-500">
                  Separation preview
                </span>
                <span className="text-2xs text-mist-500">illustrative animation</span>
              </div>
              <VoiceSplitDiagram />
            </div>
            <p className="mt-3 text-center text-2xs text-mist-500">
              One mixed recording splits into separate audio tracks.
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
