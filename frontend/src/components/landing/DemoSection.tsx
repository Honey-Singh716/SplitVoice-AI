import { useState } from "react";
import { GitBranch, Pause, Play, SlidersHorizontal } from "lucide-react";
import Waveform from "./Waveform";
import Reveal from "./Reveal";

interface Lane {
  id: string;
  label: string;
  sub: string;
  color: string;
  seed: number;
}

const LANES: Lane[] = [
  { id: "orig", label: "Original Recording", sub: "stereo mix · 2:14", color: "#8b968f", seed: 11 },
  { id: "spk1", label: "Speaker 01", sub: "separated track · -18 dB", color: "#4ecb8a", seed: 3 },
  { id: "spk2", label: "Speaker 02", sub: "separated track · -21 dB", color: "#d8b46a", seed: 7 },
];

/** Interactive demo — an illustrative visualization of the workspace.
 *  Waveforms are synthetic; no real audio is processed or played. */
export default function DemoSection() {
  const [playing, setPlaying] = useState<string | null>(null);
  const [compare, setCompare] = useState(false);

  const toggle = (id: string) => setPlaying((p) => (p === id ? null : id));

  return (
    <section id="demo" className="border-y border-ink-800 bg-ink-900/30">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:py-28">
        <Reveal>
          <div className="max-w-2xl">
            <p className="text-2xs font-semibold uppercase tracking-widest text-accent-400">
              Interactive demo
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Hear the separation before you commit.
            </h2>
            <p className="mt-4 text-mist-400">
              Every job produces a track workspace where you preview each
              separated voice, solo it against the original, and only export
              what sounds right. The preview below is an{" "}
              <strong className="text-mist-200">illustrative demonstration</strong>{" "}
              — synthetic waveforms showing the interface, not real AI output.
            </p>
          </div>
        </Reveal>

        <Reveal delay={120}>
          <div className="card mt-10 overflow-hidden">
            {/* toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-700 bg-ink-850/60 px-5 py-3">
              <div className="flex items-center gap-2 text-sm text-mist-300">
                <GitBranch className="h-4 w-4 text-accent-400" aria-hidden />
                <span className="font-medium">panel-interview.wav</span>
                <span className="rounded-full bg-ink-700 px-2 py-0.5 text-2xs text-mist-400">
                  speech · 2 speakers
                </span>
              </div>
              <button
                onClick={() => setCompare((c) => !c)}
                className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs transition-colors ${
                  compare
                    ? "border-accent-600/60 bg-accent-500/10 text-accent-300"
                    : "border-ink-600 text-mist-400 hover:text-mist-200"
                }`}
                aria-pressed={compare}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden />
                {compare ? "Separated view" : "Compare: original vs separated"}
              </button>
            </div>

            {/* lanes */}
            <div className="divide-y divide-ink-800">
              {LANES.map((lane) => {
                const isPlaying = playing === lane.id;
                const dimmed = compare && playing !== null && lane.id !== playing;
                return (
                  <div
                    key={lane.id}
                    className={`flex items-center gap-4 px-5 py-4 transition-opacity sm:gap-6 ${dimmed ? "opacity-40" : ""}`}
                  >
                    <button
                      onClick={() => toggle(lane.id)}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-ink-600 text-mist-200 transition-colors hover:border-accent-600 hover:text-accent-300"
                      aria-label={`${isPlaying ? "Pause" : "Play"} ${lane.label} preview`}
                      aria-pressed={isPlaying}
                    >
                      {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="ml-0.5 h-4 w-4" />}
                    </button>
                    <div className="w-32 shrink-0 sm:w-44">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: lane.color }} />
                        <span className="truncate text-sm font-medium text-mist-100">{lane.label}</span>
                      </div>
                      <p className="mt-0.5 truncate text-2xs text-mist-500">{lane.sub}</p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <Waveform
                        seed={lane.seed}
                        bars={compare ? 120 : 96}
                        color={lane.color}
                        height={40}
                        playing={isPlaying}
                      />
                    </div>
                    <div className="hidden w-16 shrink-0 text-right font-mono text-2xs text-mist-500 sm:block">
                      {lane.id === "orig" ? "2ch" : "1ch"}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-ink-700 bg-ink-850/40 px-5 py-3 text-2xs text-mist-500">
              Synthetic visualization for demonstration — the real workspace plays
              your actual separated WAV files through the Web Audio API.
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
