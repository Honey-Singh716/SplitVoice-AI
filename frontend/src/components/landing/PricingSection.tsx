import { Link } from "react-router-dom";
import { Check, Clock } from "lucide-react";
import Reveal from "./Reveal";

/** Proposed product tiers — clearly marked as planned, not live features.
 *  Only Free reflects the current deployment. */
const TIERS = [
  {
    name: "Free",
    status: "Available now",
    price: "₹0",
    desc: "Full product during early access — processing capacity is shared and finite.",
    features: [
      "Speech separation (up to 2 speakers)",
      "Music separation (4 stems)",
      "Full track workspace & WAV/MP3 export",
      "Private storage, no setup",
    ],
    cta: "Create free account",
    highlight: true,
  },
  {
    name: "Pro",
    status: "Planned",
    price: "TBD",
    desc: "Higher processing limits and priority queue when capacity grows.",
    features: [
      "Longer recordings",
      "Priority job queue",
      "Larger storage quota",
      "More export formats",
    ],
    cta: null,
  },
  {
    name: "Studio",
    status: "Planned",
    price: "TBD",
    desc: "Higher-volume workflows for teams and producers.",
    features: [
      "Batch processing",
      "API access",
      "Team workspaces",
      "Extended retention options",
    ],
    cta: null,
  },
];

export default function PricingSection() {
  return (
    <section id="pricing" className="scroll-mt-20 border-t border-ink-800 bg-ink-900/30">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:py-28">
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-2xs font-semibold uppercase tracking-widest text-accent-400">Pricing</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Simple pricing. No surprises.
            </h2>
            <p className="mt-4 text-mist-400">
              VoiceSplit is free during early access. Pro and Studio tiers are
              planned — shown here for transparency, not yet available.
            </p>
          </div>
        </Reveal>

        <div className="mx-auto mt-12 grid max-w-5xl gap-6 md:grid-cols-3">
          {TIERS.map((t, i) => (
            <Reveal key={t.name} delay={i * 100}>
              <div
                className={`card flex h-full flex-col p-7 ${
                  t.highlight ? "border-accent-700/50" : "opacity-90"
                }`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold">{t.name}</h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-2xs font-semibold ${
                      t.highlight
                        ? "bg-accent-500/15 text-accent-300"
                        : "bg-ink-800 text-mist-400"
                    }`}
                  >
                    {t.status}
                  </span>
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  <span className="text-3xl font-bold">{t.price}</span>
                  {t.price === "₹0" && <span className="text-sm text-mist-500">/ during early access</span>}
                </div>
                <p className="mt-2 text-sm leading-6 text-mist-400">{t.desc}</p>
                <ul className="mt-6 flex-1 space-y-3">
                  {t.features.map((f) => (
                    <li key={f} className="flex items-start gap-3 text-sm text-mist-200">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent-400" aria-hidden />
                      {f}
                    </li>
                  ))}
                </ul>
                {t.cta ? (
                  <Link to="/register" className="btn-primary mt-8 w-full py-3">
                    {t.cta}
                  </Link>
                ) : (
                  <p className="mt-8 flex items-center justify-center gap-1.5 text-xs text-mist-500">
                    <Clock className="h-3.5 w-3.5" aria-hidden /> Not available yet
                  </p>
                )}
              </div>
            </Reveal>
          ))}
        </div>

        <Reveal delay={200}>
          <p className="mx-auto mt-8 max-w-2xl text-center text-2xs leading-5 text-mist-500">
            Actual limits today: per-user storage quota (~5 GB), job rate limits,
            and file size/duration caps enforced server-side. Processing is
            shared across early-access users — long files take proportionally
            longer.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
