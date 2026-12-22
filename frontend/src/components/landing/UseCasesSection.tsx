import { Mic2, Users, MessagesSquare, Music2, Clapperboard, BookOpen } from "lucide-react";
import Reveal from "./Reveal";

const CASES = [
  {
    icon: Mic2,
    title: "Podcast production",
    problem: "Remote guests and hosts talk over each other. Editing overlapped speech by hand takes hours.",
    solution: "Isolate each voice into its own track, then balance levels and cut bleed in your DAW.",
    tag: "Core",
    tone: "green",
  },
  {
    icon: MessagesSquare,
    title: "Interviews & meetings",
    problem: "A single microphone captures everyone at once — transcription and quoting become guesswork.",
    solution: "Separated speaker tracks give cleaner diarization input and attributable quotes.",
    tag: "Core",
    tone: "green",
  },
  {
    icon: Users,
    title: "Content creation",
    problem: "Creators need clean voice stems for videos, courses and voiceovers recorded in imperfect conditions.",
    solution: "Pull the voice you want and mute or drop the rest before export.",
    tag: "Core",
    tone: "green",
  },
  {
    icon: Music2,
    title: "Music & audio production",
    problem: "Separating individual singers from a full mix is an open research problem, not a solved product feature.",
    solution: "Vocal-vs-instrument stems are available today via Demucs — labeled experimental. Per-singer isolation depends on the model and is never faked.",
    tag: "Experimental",
    tone: "amber",
  },
  {
    icon: Clapperboard,
    title: "Film & post-production",
    problem: "Dialogue recorded on a boom or lav often overlaps with room tone, ADR and secondary speakers.",
    solution: "Extract dialogue stems for cleanup, ADR matching and accessible mixes.",
    tag: "Core",
    tone: "green",
  },
  {
    icon: BookOpen,
    title: "Research & analysis",
    problem: "Linguists and analysts need isolated speech for study — but recordings rarely separate voices cleanly.",
    solution: "Batch-separate interview corpora into per-speaker audio for downstream tooling.",
    tag: "Core",
    tone: "green",
  },
];

const TONE: Record<string, string> = {
  green: "border-accent-700/50 bg-accent-500/10 text-accent-300",
  amber: "border-amber-700/50 bg-amber-500/10 text-amber-300",
};

export default function UseCasesSection() {
  return (
    <section id="use-cases" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-20 sm:px-6 lg:py-28">
      <Reveal>
        <div className="max-w-2xl">
          <p className="text-2xs font-semibold uppercase tracking-widest text-accent-400">Use cases</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            Built for recordings where voices collide.
          </h2>
          <p className="mt-4 text-mist-400">
            Speech separation is the core, validated use case. Music vocal
            separation is experimental and labeled as such — capability claims
            always match what the selected model can actually do.
          </p>
        </div>
      </Reveal>

      <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {CASES.map((c, i) => (
          <Reveal key={c.title} delay={(i % 3) * 80}>
            <article className="card group flex h-full flex-col p-6 transition-colors hover:border-accent-700/50">
              <div className="flex items-start justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink-800">
                  <c.icon className="h-5 w-5 text-accent-400" aria-hidden />
                </span>
                <span className={`rounded-full border px-2 py-0.5 text-2xs font-medium ${TONE[c.tone]}`}>
                  {c.tag}
                </span>
              </div>
              <h3 className="mt-4 font-semibold">{c.title}</h3>
              <p className="mt-2 text-sm leading-6 text-mist-400">
                <span className="text-mist-300">The problem: </span>{c.problem}
              </p>
              <p className="mt-2 text-sm leading-6 text-mist-400">
                <span className="text-accent-300/80">What VoiceSplit does: </span>{c.solution}
              </p>
            </article>
          </Reveal>
        ))}
      </div>
    </section>
  );
}
