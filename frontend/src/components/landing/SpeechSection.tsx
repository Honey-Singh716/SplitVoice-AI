import { Mic2, ArrowRight } from "lucide-react";
import Reveal from "./Reveal";
import Waveform from "./Waveform";

/** Speech separation spotlight — "Make Every Voice Heard." */
export default function SpeechSection() {
  return (
    <section id="speech" className="py-20">
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
        <Reveal>
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-accent-400">
            Speech separation
          </p>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Make Every Voice <span className="text-accent-400">Heard.</span>
          </h2>
          <p className="mt-5 leading-7 text-mist-400">
            Overlapping speakers blur into one signal. Our speech engine isolates
            up to two voices into separate tracks — for podcasts, interviews,
            meetings and lectures.
          </p>
          <ul className="mt-6 space-y-3 text-sm text-mist-300">
            {[
              "Overlapping speech isolation (currently 2 speakers)",
              "Independent speaker playback and download",
              "Compare original vs separated audio",
            ].map((f) => (
              <li key={f} className="flex items-start gap-2.5">
                <Mic2 className="mt-0.5 h-4 w-4 shrink-0 text-accent-400" aria-hidden />
                {f}
              </li>
            ))}
          </ul>
          <a href="#demo" className="btn-secondary mt-8 inline-flex">
            See it in action <ArrowRight className="h-4 w-4" />
          </a>
        </Reveal>
        <Reveal delay={150}>
          <div className="card p-6">
            <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-mist-500">
              Overlapping voices → separate tracks
            </p>
            <div className="space-y-3">
              <div className="rounded-xl border border-ink-700 bg-ink-900/60 p-4">
                <p className="mb-2 text-2xs font-semibold text-mist-400">Mixed input</p>
                <Waveform seed={17} bars={80} color="#5b6660" height={40} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-accent-500/30 bg-accent-500/5 p-4">
                  <p className="mb-2 text-2xs font-semibold text-accent-300">Speaker 01</p>
                  <Waveform seed={23} bars={60} color="#4ecb8a" height={32} />
                </div>
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
                  <p className="mb-2 text-2xs font-semibold text-amber-300">Speaker 02</p>
                  <Waveform seed={31} bars={60} color="#d8b46a" height={32} />
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
