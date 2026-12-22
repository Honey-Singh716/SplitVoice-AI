import {
  AudioLines, Download, FileAudio, Layers, MonitorPlay, Workflow,
} from "lucide-react";
import Reveal from "./Reveal";
import Waveform from "./Waveform";

const FEATURES = [
  {
    icon: AudioLines,
    title: "Overlapping speech separation",
    body: "When two or more people talk at once, VoiceSplit separates the mixture into individual speaker waveforms — synchronized to the original timeline. This is source separation, not just speaker diarization: you get real audio, not timestamps.",
    visual: "wave",
    wide: true,
  },
  {
    icon: Layers,
    title: "Individual speaker tracks",
    body: "Each detected source becomes its own track with label, duration and sample-rate metadata — ready to audition, rename and export.",
    visual: "lanes",
    wide: false,
  },
  {
    icon: MonitorPlay,
    title: "Listen before you download",
    body: "The track workspace plays every separated file through a real Web Audio mix engine — solo, mute and per-track volume, with a shared timeline and playhead.",
    visual: "wave",
    wide: false,
  },
  {
    icon: Download,
    title: "Export that matches your workflow",
    body: "Download individual WAV tracks or a server-rendered combined mixdown in WAV or MP3. Exports are generated from your actual track files — no re-encoding surprises.",
    visual: "lanes",
    wide: true,
  },
  {
    icon: Workflow,
    title: "A pipeline you can inspect",
    body: "Jobs move through real stages — download, probe, separate, encode, upload — with live progress reported by the processing service. Failures explain themselves; nothing is faked.",
    visual: "steps",
    wide: false,
  },
  {
    icon: FileAudio,
    title: "Recording compatibility",
    body: "WAV, MP3, FLAC, OGG, M4A, AAC and OPUS uploads, validated by content — not just file extension. Size and duration limits come from your server config and are enforced before processing.",
    visual: "formats",
    wide: false,
  },
];

function FeatureVisual({ kind }: { kind: string }) {
  switch (kind) {
    case "lanes":
      return (
        <div className="space-y-2">
          {[["#4ecb8a", 3], ["#d8b46a", 7], ["#8b968f", 11]].map(([c, s]) => (
            <Waveform key={s as number} seed={s as number} bars={80} color={c as string} height={26} />
          ))}
        </div>
      );
    case "steps":
      return (
        <div className="flex flex-wrap items-center gap-2 font-mono text-2xs">
          {["upload", "probe", "separate", "encode", "upload"].map((s, i) => (
            <span key={s} className="flex items-center gap-2">
              <span className="rounded-md border border-ink-600 bg-ink-800 px-2.5 py-1 text-mist-300">{s}</span>
              {i < 4 && <span className="text-accent-500">→</span>}
            </span>
          ))}
        </div>
      );
    case "formats":
      return (
        <div className="flex flex-wrap gap-2">
          {["WAV", "MP3", "FLAC", "OGG", "M4A", "AAC", "OPUS"].map((f) => (
            <span key={f} className="rounded-md border border-ink-600 bg-ink-800 px-2.5 py-1 font-mono text-2xs text-mist-300">
              {f}
            </span>
          ))}
        </div>
      );
    default:
      return (
        <div className="grid grid-cols-2 gap-3">
          <Waveform seed={5} bars={64} color="#4ecb8a" height={48} />
          <Waveform seed={9} bars={64} color="#8b968f" height={48} />
        </div>
      );
  }
}

export default function FeaturesSection() {
  return (
    <section id="features" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-20 sm:px-6 lg:py-28">
      <Reveal>
        <div className="max-w-2xl">
          <p className="text-2xs font-semibold uppercase tracking-widest text-accent-400">Features</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            A real separation pipeline, end to end.
          </h2>
          <p className="mt-4 text-mist-400">
            Not a wrapper around a demo model — a modular system where every
            stage is inspectable and every capability is declared honestly.
          </p>
        </div>
      </Reveal>

      <div className="mt-12 space-y-6">
        {FEATURES.map((f, i) => (
          <Reveal key={f.title} delay={(i % 2) * 80}>
            <article
              className={`card grid gap-6 p-6 sm:p-8 lg:items-center ${
                f.wide ? "lg:grid-cols-2" : "lg:grid-cols-[1fr_320px]"
              }`}
            >
              <div>
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-500/10">
                    <f.icon className="h-5 w-5 text-accent-400" aria-hidden />
                  </span>
                  <h3 className="text-lg font-semibold">{f.title}</h3>
                </div>
                <p className="mt-3 max-w-xl text-sm leading-6 text-mist-400">{f.body}</p>
              </div>
              <div className="rounded-xl border border-ink-700 bg-ink-850/50 p-4">
                <FeatureVisual kind={f.visual} />
              </div>
            </article>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
