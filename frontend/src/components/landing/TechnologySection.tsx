import { ArrowDown, ArrowRight, Cpu, GitCompareArrows } from "lucide-react";
import Reveal from "./Reveal";

const PIPELINE = [
  { step: "Ingest", desc: "Signed-URL upload to private storage; ffprobe metadata extraction." },
  { step: "Preprocess", desc: "ffmpeg decode → mono/stereo PCM; resample to the model's native rate; RMS normalization only where appropriate." },
  { step: "Separate", desc: "Chunked CPU inference through a pluggable adapter — SepFormer-Libri2Mix for speech (8 kHz, 2 sources)." },
  { step: "Reconstruct", desc: "Per-source waveforms re-encoded to WAV at the target rate; duration and signal integrity validated." },
  { step: "Deliver", desc: "Tracks uploaded to private storage; the workspace streams them via short-lived signed URLs." },
];

const MODELS = [
  {
    name: "SepFormer (SpeechBrain)",
    role: "Speech separation",
    detail: "sepformer-libri2mix · 8 kHz mono · 2 speakers · ~350 MB · Apache-2.0 · CPU-feasible",
    status: "core",
  },
  {
    name: "pyannote",
    role: "Diarization & embeddings",
    detail: "Speaker labels and embeddings — supporting metadata, never a substitute for separation.",
    status: "support",
  },
  {
    name: "Demucs",
    role: "Music stems",
    detail: "Vocals vs instrumental — NOT per-singer isolation. Experimental, ~6 GB RAM.",
    status: "experimental",
  },
];

const STATUS_STYLE: Record<string, string> = {
  core: "border-accent-700/50 bg-accent-500/10 text-accent-300",
  support: "border-ink-600 bg-ink-800 text-mist-300",
  experimental: "border-amber-700/50 bg-amber-500/10 text-amber-300",
};

export default function TechnologySection() {
  return (
    <section id="technology" className="scroll-mt-20 border-y border-ink-800 bg-ink-900/30">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:py-28">
        <Reveal>
          <div className="max-w-2xl">
            <p className="text-2xs font-semibold uppercase tracking-widest text-accent-400">
              Audio processing technology
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Built Around the Science of Sound.
            </h2>
            <p className="mt-4 text-mist-400">
              VoiceSplit is a modular pipeline, not a black box. Every adapter
              declares its real capabilities — speaker count, sample rate,
              license, memory footprint — and the UI shows those limits before
              you spend compute.
            </p>
          </div>
        </Reveal>

        {/* Pipeline diagram */}
        <Reveal delay={100}>
          <div className="card mt-12 p-6 sm:p-8">
            <div className="mb-6 flex items-center gap-2 text-sm font-medium text-mist-300">
              <Cpu className="h-4 w-4 text-accent-400" aria-hidden />
              Separation pipeline
            </div>
            <ol className="grid gap-4 sm:grid-cols-5">
              {PIPELINE.map((p, i) => (
                <li key={p.step} className="relative">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-2xs text-accent-500">{String(i + 1).padStart(2, "0")}</span>
                    <h3 className="text-sm font-semibold">{p.step}</h3>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-mist-400">{p.desc}</p>
                  {i < PIPELINE.length - 1 && (
                    <ArrowRight className="absolute -right-3 top-1 hidden h-4 w-4 text-ink-600 sm:block" aria-hidden />
                  )}
                </li>
              ))}
            </ol>
            <div className="mt-6 flex items-center gap-2 border-t border-ink-700 pt-4 text-2xs text-mist-500">
              <ArrowDown className="h-3.5 w-3.5" aria-hidden />
              Processing workers claim jobs over HTTP polling — no Redis, no Celery, no GPU required.
            </div>
          </div>
        </Reveal>

        {/* Speech vs singing distinction */}
        <Reveal delay={140}>
          <div className="mt-8 grid gap-5 lg:grid-cols-2">
            <div className="card border-accent-700/30 p-6">
              <div className="flex items-center gap-2">
                <GitCompareArrows className="h-4 w-4 text-accent-400" aria-hidden />
                <h3 className="font-semibold">Speech separation — core</h3>
              </div>
              <p className="mt-3 text-sm leading-6 text-mist-400">
                Trained on Libri2Mix, SepFormer separates <em>who is speaking</em>{" "}
                in overlapped conversational audio into per-speaker waveforms.
                Benchmarks on the research split reach ~20 dB SI-SNRi — real,
                published numbers, not marketing claims. Limitations: currently
                2 sources, 8 kHz bandwidth, CPU-paced.
              </p>
            </div>
            <div className="card border-amber-700/30 p-6">
              <div className="flex items-center gap-2">
                <GitCompareArrows className="h-4 w-4 text-amber-400" aria-hidden />
                <h3 className="font-semibold">Singing separation — experimental</h3>
              </div>
              <p className="mt-3 text-sm leading-6 text-mist-400">
                Demucs separates <em>vocals from instruments</em> — a different
                task from isolating individual singers. Multi-singer models
                exist in research (e.g. MedleyVox) but their weights aren't
                publicly released, so we do not pretend per-singer extraction
                works. Vocal stems are labeled accurately in the UI.
              </p>
            </div>
          </div>
        </Reveal>

        {/* Model registry */}
        <Reveal delay={160}>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {MODELS.map((m) => (
              <div key={m.name} className="card p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">{m.name}</h3>
                  <span className={`rounded-full border px-2 py-0.5 text-2xs ${STATUS_STYLE[m.status]}`}>
                    {m.status}
                  </span>
                </div>
                <p className="mt-1 text-2xs uppercase tracking-wide text-mist-500">{m.role}</p>
                <p className="mt-3 text-xs leading-5 text-mist-400">{m.detail}</p>
              </div>
            ))}
          </div>
        </Reveal>

        {/* Formats + capabilities */}
        <Reveal delay={180}>
          <div className="mt-8 grid gap-5 lg:grid-cols-2">
            <div className="card p-6">
              <h3 className="font-semibold">Supported formats</h3>
              <div className="mt-4 flex flex-wrap gap-2">
                {["WAV", "MP3", "FLAC", "OGG", "M4A", "AAC", "OPUS"].map((f) => (
                  <span key={f} className="rounded-md border border-ink-600 bg-ink-800 px-3 py-1.5 font-mono text-xs text-mist-200">
                    {f}
                  </span>
                ))}
              </div>
              <p className="mt-4 text-xs leading-5 text-mist-400">
                Validation inspects content, not just extensions. Uploads are
                capped by your server config (default 500 MB, 1 hour) — limits
                are shown in the app before you upload.
              </p>
            </div>
            <div className="card p-6">
              <h3 className="font-semibold">Product capabilities</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-mist-300">
                {[
                  "Per-speaker WAV tracks with real waveforms",
                  "Mute, solo, volume and rename in the track editor",
                  "Client-side mix preview via Web Audio API",
                  "Server-rendered WAV/MP3 mixdown export",
                  "Real job progress from processing workers",
                  "Job cancellation and retry on failure",
                ].map((c) => (
                  <li key={c} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-400" />
                    {c}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
