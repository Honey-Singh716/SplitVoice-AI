import { Link } from "react-router-dom";
import { Check, MonitorSmartphone, CloudOff, HardDrive } from "lucide-react";
import Reveal from "./Reveal";

const FREE = [
  "Unlimited projects & jobs (rate-limited)",
  "Speech separation — up to model speaker limit",
  "Track workspace: solo, mute, rename, preview",
  "Individual WAV + WAV/MP3 mixdown exports",
  "Hosted CPU processing — no GPU needed",
  "Private storage with signed URLs",
];

const NOTES = [
  { icon: MonitorSmartphone, t: "CPU inference, not GPU", d: "Right-sized CPU workers keep costs low — no GPU cluster, no per-minute billing." },
  { icon: CloudOff, t: "No paid APIs", d: "Supabase free tier + Cloudflare Pages. Infrastructure stays minimal by design." },
  { icon: HardDrive, t: "Storage quotas apply", d: "Per-user storage is capped (default ~5 GB) with configurable expiry on uploads." },
];

export default function PricingSection() {
  return (
    <section id="pricing" className="scroll-mt-20 border-t border-ink-800 bg-ink-900/30">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:py-28">
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-2xs font-semibold uppercase tracking-widest text-accent-400">Pricing</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Free, because the compute is yours.
            </h2>
            <p className="mt-4 text-mist-400">
              VoiceSplit runs separation on CPU inference workers — no GPU
              cluster, no per-minute billing. The service layer is a job queue,
              auth and private storage. There are no paid plans today and no
              feature gates.
            </p>
          </div>
        </Reveal>

        <div className="mx-auto mt-12 grid max-w-4xl gap-6 lg:grid-cols-[1.2fr_1fr]">
          <Reveal>
            <div className="card flex h-full flex-col border-accent-700/40 p-8">
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-bold">₹0</span>
                <span className="text-sm text-mist-500">/ during early access</span>
              </div>
              <p className="mt-2 text-sm text-mist-400">
                The full product, running on free-tier infrastructure and your
                own CPU.
              </p>
              <ul className="mt-6 flex-1 space-y-3">
                {FREE.map((f) => (
                  <li key={f} className="flex items-start gap-3 text-sm text-mist-200">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent-400" aria-hidden />
                    {f}
                  </li>
                ))}
              </ul>
              <Link to="/register" className="btn-primary mt-8 w-full py-3">
                Create free account
              </Link>
            </div>
          </Reveal>

          <div className="flex flex-col gap-4">
            {NOTES.map((n, i) => (
              <Reveal key={n.t} delay={i * 90}>
                <div className="card flex items-start gap-4 p-5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ink-800">
                    <n.icon className="h-4.5 w-4.5 text-accent-400" aria-hidden />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold">{n.t}</h3>
                    <p className="mt-1 text-xs leading-5 text-mist-400">{n.d}</p>
                  </div>
                </div>
              </Reveal>
            ))}
            <Reveal delay={280}>
              <p className="px-2 text-2xs leading-5 text-mist-500">
                Processing capacity is finite — concurrent jobs are queued
                and longer files take proportionally longer. Usage limits exist
                to keep the free tier viable; paid tiers may arrive later and
                nothing is paywalled today.
              </p>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
