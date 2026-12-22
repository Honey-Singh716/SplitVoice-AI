import Reveal from "./Reveal";
import Waveform from "./Waveform";

/** Editorial interlude: why the problem is hard — sets up the tech section. */
export default function ProblemSection() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:py-28">
      <div className="grid items-center gap-12 lg:grid-cols-2">
        <Reveal>
          <p className="text-2xs font-semibold uppercase tracking-widest text-accent-400">
            The problem
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            Overlapping voices are a genuinely hard problem.
          </h2>
          <div className="mt-6 space-y-4 text-mist-400">
            <p className="leading-7">
              When two people speak at once, their voices share the same
              frequencies at the same moments. A single microphone doesn't
              record "Speaker A" and "Speaker B" — it records one summed signal
              where the voices are mathematically entangled.
            </p>
            <p className="leading-7">
              Simple tricks fail: muting one voice also removes parts of the
              other, because they overlap in time <em>and</em> frequency.
              Phase cancellation and spectral masking help but leave artifacts —
              the robotic, underwater sound you hear in cheap "voice isolator"
              tools.
            </p>
            <p className="leading-7">
              Modern separation models like SepFormer learn to untangle these
              mixtures using deep neural networks trained on hundreds of hours
              of overlapping speech. It's probabilistic — excellent on clean
              speech, weaker on heavy noise or singing — which is why VoiceSplit
              labels capabilities honestly instead of promising magic.
            </p>
          </div>
        </Reveal>

        <Reveal delay={140}>
          <div className="card p-6">
            <p className="mb-4 text-2xs font-medium uppercase tracking-wide text-mist-500">
              One mixed signal → two sources
            </p>
            {/* mixture */}
            <div className="mb-2 flex items-center gap-3">
              <span className="w-20 shrink-0 text-2xs text-mist-400">Mixed input</span>
              <div className="min-w-0 flex-1">
                <Waveform seed={31} bars={120} color="#8b968f" height={48} />
              </div>
            </div>
            {/* split visualization */}
            <div className="my-3 flex justify-center" aria-hidden>
              <svg width="24" height="40" viewBox="0 0 24 40" className="text-accent-500">
                <path d="M12 0v14M12 14l-6 8M12 14l6 8M12 22v18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </div>
            <div className="space-y-2">
              {[
                { label: "Speaker 01", color: "#4ecb8a", seed: 3 },
                { label: "Speaker 02", color: "#d8b46a", seed: 7 },
              ].map((s) => (
                <div key={s.label} className="flex items-center gap-3 rounded-lg border border-ink-700 bg-ink-850/50 p-3">
                  <span className="w-20 shrink-0 text-2xs text-mist-400">{s.label}</span>
                  <div className="min-w-0 flex-1">
                    <Waveform seed={s.seed} bars={120} color={s.color} height={36} />
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-4 text-2xs leading-5 text-mist-500">
              Conceptual diagram — real outputs are WAV files you can audition
              in the track workspace.
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
