import { ArrowRight, MessagesSquare, Music2 } from "lucide-react";
import Reveal from "./Reveal";
import Waveform from "./Waveform";

const CARDS = [
  {
    icon: MessagesSquare,
    title: "Human Voices",
    desc: "Separate multiple speakers from overlapping conversations and recordings into individual tracks.",
    anchor: "#demo",
    cta: "Explore Speech Separation",
    visual: (
      <div className="space-y-2">
        <Waveform seed={5} bars={64} color="#4ecb8a" height={26} />
        <Waveform seed={9} bars={64} color="#d8b46a" height={26} />
      </div>
    ),
  },
  {
    icon: Music2,
    title: "Music Separation",
    desc: "Extract vocals, drums, bass and other instruments from your recordings — stem by stem.",
    anchor: "#music",
    cta: "Explore Music Separation",
    visual: (
      <div className="grid grid-cols-2 gap-2">
        {[
          ["Vocals", "#57ffc0"], ["Drums", "#72adff"],
          ["Bass", "#c791ff"], ["Other", "#ffc071"],
        ].map(([label, color]) => (
          <div key={label} className="rounded-lg border border-ink-700 bg-ink-900/60 p-2">
            <p className="mb-1 text-2xs font-semibold" style={{ color }}>{label}</p>
            <Waveform seed={label.length * 3} bars={32} color={color} height={18} />
          </div>
        ))}
      </div>
    ),
  },
];

/** "What would you like to separate?" — two product experiences. */
export default function ExperienceSection() {
  return (
    <section id="experiences" className="border-y border-ink-800 bg-ink-900/40 py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-accent-400">
            Choose your audio experience
          </p>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
            What would you like to separate?
          </h2>
        </Reveal>
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {CARDS.map((c, i) => (
            <Reveal key={c.title} delay={i * 120}>
              <a
                href={c.anchor}
                className="group card block h-full p-7 transition-all duration-300 hover:-translate-y-1 hover:border-accent-500/40"
              >
                <div className="mb-5 flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-xl border border-accent-500/30 bg-accent-500/10 text-accent-300">
                    <c.icon className="h-5 w-5" aria-hidden />
                  </span>
                  <h3 className="text-xl font-bold">{c.title}</h3>
                </div>
                <p className="mb-6 text-sm leading-6 text-mist-400">{c.desc}</p>
                <div className="mb-6 rounded-xl border border-ink-700 bg-ink-950/60 p-3">
                  {c.visual}
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent-300 transition group-hover:gap-2.5">
                  {c.cta} <ArrowRight className="h-4 w-4" aria-hidden />
                </span>
              </a>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
