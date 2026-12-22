import { Disc3, Mic2, Drum, AudioWaveform, Layers, AlertTriangle } from "lucide-react";
import Reveal from "./Reveal";
import Waveform from "./Waveform";

const STEMS = [
  { name: "Vocals", color: "#4ecb8a", seed: 3, desc: "Lead & backing vocals (all singers summed)", icon: Mic2 },
  { name: "Drums", color: "#d8b46a", seed: 7, desc: "Kick, snare, hats & percussion", icon: Drum },
  { name: "Bass", color: "#8ab4f8", seed: 11, desc: "Bass guitar & low-end", icon: AudioWaveform },
  { name: "Other", color: "#b48ce8", seed: 17, desc: "Guitars, keys, synths & remaining instruments", icon: Layers },
];

const DEMOS = [
  {
    title: "Vocal isolation",
    body: "Hear the vocal stem alone — acapella for practice, mixing and analysis. Mute it in the workspace to audition the instrumental.",
    accent: "#4ecb8a",
  },
  {
    title: "Drum & bass separation",
    body: "Percussion and low-end come out as independent stems, so you can rebalance a mix or extract a rhythm section.",
    accent: "#d8b46a",
  },
  {
    title: "Instrument grouping",
    body: "Guitars, keys and synths land in the 'Other' stem — grouped, not individually isolated. Honest labeling, real waveforms.",
    accent: "#b48ce8",
  },
];

/** Music stem separation showcase — honest about model capabilities. */
export default function MusicSection() {
  return (
    <section id="music" className="scroll-mt-20 border-y border-ink-800 bg-ink-900/30">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:py-28">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:items-center">
          <Reveal>
            <p className="text-2xs font-semibold uppercase tracking-widest text-accent-400">
              Music Intelligence
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Every Layer of Music.{" "}
              <span className="text-accent-400">Within Reach.</span>
            </h2>
            <p className="mt-4 text-mist-400">
              Separate vocals and instruments from your music with AI-powered
              source separation. Upload a track, get real stems — vocals,
              drums, bass and other instruments — each as its own playable,
              downloadable WAV.
            </p>
            <div className="mt-6 flex items-start gap-3 rounded-xl border border-amber-700/40 bg-amber-950/20 p-4">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden />
              <p className="text-xs leading-5 text-amber-200/90">
                Current models produce <strong>4 stems</strong>: Vocals, Drums,
                Bass, Other. Guitar and piano are <em>not</em> separated
                individually — they share the Other stem. Per-singer and
                per-instrument isolation beyond this is research-grade and
                labeled as such.
              </p>
            </div>
          </Reveal>

          {/* Stem deck visualization */}
          <Reveal delay={140}>
            <div className="card overflow-hidden p-5">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-medium text-mist-200">
                  <Disc3 className="h-4 w-4 text-accent-400" aria-hidden />
                  midnight-drive.mp3
                </div>
                <span className="rounded-full bg-ink-700 px-2 py-0.5 text-2xs text-mist-400">
                  music · 4 stems
                </span>
              </div>
              <div className="space-y-2.5">
                {STEMS.map((s) => (
                  <div key={s.name} className="flex items-center gap-3 rounded-lg border border-ink-700 bg-ink-850/50 p-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ backgroundColor: `${s.color}1a` }}>
                      <s.icon className="h-4 w-4" style={{ color: s.color }} aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-medium text-mist-100">{s.name}</span>
                        <span className="hidden truncate text-2xs text-mist-500 sm:block">{s.desc}</span>
                      </div>
                      <div className="mt-1.5"><Waveform seed={s.seed} bars={110} color={s.color} height={30} /></div>
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-2xs text-mist-500">
                Stem deck preview — synthetic waveforms. Real stems are WAV
                files in your track workspace.
              </p>
            </div>
          </Reveal>
        </div>

        {/* Use demonstrations */}
        <div className="mt-14 grid gap-5 sm:grid-cols-3">
          {DEMOS.map((d, i) => (
            <Reveal key={d.title} delay={i * 90}>
              <div className="card h-full p-6">
                <div className="h-1 w-10 rounded-full" style={{ backgroundColor: d.accent }} />
                <h3 className="mt-4 font-semibold">{d.title}</h3>
                <p className="mt-2 text-sm leading-6 text-mist-400">{d.body}</p>
              </div>
            </Reveal>
          ))}
        </div>

        <Reveal delay={120}>
          <p className="mt-10 text-sm text-mist-400">
            Processing uses <strong className="text-mist-200">Demucs (htdemucs, MIT license)</strong>{" "}
            — a proven open-source music separation model — on our hosted CPU
            workers. Expect minutes of processing per minute of audio; longer
            songs queue normally. Separation quality depends on the mix —
            dense, heavily compressed masters separate less cleanly than
            stems-friendly productions.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
