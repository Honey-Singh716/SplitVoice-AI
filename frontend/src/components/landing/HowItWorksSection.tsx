import Reveal from "./Reveal";
import Waveform from "./Waveform";

const STEPS = [
  {
    n: "01",
    title: "Upload",
    body: "Drag in a recording — WAV, MP3, FLAC, M4A and more. Size, duration and format are validated against your server's real limits before anything is queued.",
    icon: "M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5-5 5 5M12 5v12",
  },
  {
    n: "02",
    title: "Analyze",
    body: "Your job enters the processing queue. A backend worker claims it, downloads the source over a signed URL, and probes the audio — sample rate, channels, duration — before inference.",
    icon: "M12 3l1.9 5.7L19.6 10l-5.7 1.9L12 17.6l-1.9-5.7L4.4 10l5.7-1.3L12 3z",
  },
  {
    n: "03",
    title: "Separate",
    body: "The separation model runs chunked CPU inference — SepFormer for speech — emitting one waveform per detected source. Real compute, real time.",
    icon: "M3 12h3l2-6 4 12 2-6h7",
  },
  {
    n: "04",
    title: "Preview",
    body: "Tracks land in your workspace synchronized on one timeline. Solo, mute, rename and compare against the original before exporting anything.",
    icon: "M9 18V6l10-2v11M9 18a3 3 0 11-6 0 3 3 0 016 0zm10-2a3 3 0 11-6 0 3 3 0 016 0z",
  },
  {
    n: "05",
    title: "Export",
    body: "Download individual WAV tracks or a server-rendered WAV/MP3 mixdown built from the actual separated files.",
    icon: "M12 3v12m0 0l-4-4m4 4l4-4M4 21h16",
  },
];

export default function HowItWorksSection() {
  return (
    <section id="how-it-works" className="scroll-mt-20 border-y border-ink-800 bg-ink-900/30">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:py-28">
        <Reveal>
          <div className="max-w-2xl">
            <p className="text-2xs font-semibold uppercase tracking-widest text-accent-400">How it works</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              From messy mix to separate tracks.
            </h2>
            <p className="mt-4 text-mist-400">
              Everything happens server-side: you upload, our processing
              pipeline does the rest. No installs, no configuration, no GPU —
              just audio in, separated tracks out.
            </p>
          </div>
        </Reveal>

        {/* Horizontal workflow — desktop; stacks on mobile */}
        <div className="relative mt-14">
          <div className="absolute left-0 right-0 top-7 hidden h-px bg-gradient-to-r from-transparent via-ink-600 to-transparent lg:block" aria-hidden />
          <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
            {STEPS.map((s, i) => (
              <Reveal key={s.n} delay={i * 90}>
                <li className="relative">
                  <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl border border-ink-600 bg-ink-900">
                    <svg viewBox="0 0 24 24" className="h-6 w-6 text-accent-400" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d={s.icon} />
                    </svg>
                  </div>
                  <p className="mt-4 font-mono text-2xs text-accent-500">Step {s.n}</p>
                  <h3 className="mt-1 text-base font-semibold">{s.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-mist-400">{s.body}</p>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>

        {/* Processing strip */}
        <Reveal delay={150}>
          <div className="card mt-14 flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <Waveform seed={21} bars={40} color="#4ecb8a" height={28} className="mt-1 w-40 shrink-0" />
              <div>
                <h3 className="font-semibold">Hosted processing, zero setup</h3>
                <p className="mt-1 text-sm text-mist-400">
                  Jobs are picked up automatically by our inference workers.
                  Concurrency is capped to protect memory; if the queue is
                  busy your job waits its turn — progress is always real.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2 rounded-lg border border-ink-600 bg-ink-800 px-4 py-2 font-mono text-xs text-mist-300">
              <span className="h-2 w-2 animate-pulse rounded-full bg-accent-400" aria-hidden />
              queue → worker → tracks
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
