import { Check } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../lib/auth";

const TIERS = [
  {
    name: "Free", price: "₹0", note: "forever",
    features: [
      "Local CPU processing via your own worker",
      "Speech separation (2 speakers)",
      "Private storage with expiring links",
      "Track preview, mute/solo, WAV export",
      "Community support",
    ],
    cta: "Start free", highlight: false,
  },
  {
    name: "Creator", price: "Coming soon", note: "waitlist",
    features: [
      "Everything in Free",
      "Higher job & storage quotas",
      "Priority worker queue",
      "Singing separation (experimental models)",
      "Mixdown export & project history",
    ],
    cta: "Join waitlist", highlight: true,
  },
];

export default function PricingPage() {
  const { session } = useAuth();
  return (
    <div className="mx-auto max-w-4xl px-4 py-14">
      <h1 className="text-center text-3xl font-bold">Pricing & usage</h1>
      <p className="mx-auto mt-3 max-w-xl text-center text-mist-400">
        VoiceSplit is designed to run at zero infrastructure cost — the heavy
        lifting happens on your own machine. Paid tiers will fund model
        improvements and hosted conveniences, never artificial limits on
        audio quality.
      </p>
      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {TIERS.map((t) => (
          <div key={t.name} className={`card p-6 ${t.highlight ? "border-accent-600/60" : ""}`}>
            <h2 className="text-lg font-semibold">{t.name}</h2>
            <p className="mt-1 text-2xl font-bold">{t.price} <span className="text-sm font-normal text-mist-500">/ {t.note}</span></p>
            <ul className="mt-5 space-y-2.5">
              {t.features.map((f) => (
                <li key={f} className="flex items-start gap-2 text-sm text-mist-300">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent-400" aria-hidden />
                  {f}
                </li>
              ))}
            </ul>
            <Link
              to={session ? "/dashboard" : "/register"}
              className={`mt-6 ${t.highlight ? "btn-primary w-full" : "btn-secondary w-full"}`}
            >
              {t.cta}
            </Link>
          </div>
        ))}
      </div>
      <p className="mt-8 text-center text-sm text-mist-500">
        Current limits are set by your plan config — see{" "}
        <code className="font-mono">GET /api/v1/config</code> for live values.
      </p>
    </div>
  );
}
