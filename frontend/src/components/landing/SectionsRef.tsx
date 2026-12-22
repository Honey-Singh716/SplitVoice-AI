import { Link } from "react-router-dom";
import { MINT, PALETTE, VsBars, VsPath } from "./ref-ui";

const wrap = "mx-auto w-[min(89%,1280px)]";

/* ---------- Features: 3 cards with generated SVGs ---------- */

function FeatureArt({ i }: { i: number }) {
  if (i === 0) {
    // separate: three signals merging into stem lanes
    return (
      <svg viewBox="0 0 260 80" className="h-[90px] w-full" aria-hidden>
        {[0, 1, 2].map((j) => (
          <g key={j}>
            <VsPath d={`M10 40H75 C140 40 125 ${15 + j * 25} 178 ${15 + j * 25}`} c={PALETTE[j]} w={2} />
            <VsBars x={180} y={15 + j * 25} w={70} n={16} h={10} c={PALETTE[j]} k={j} />
          </g>
        ))}
      </svg>
    );
  }
  if (i === 1) {
    // fine-tune: three lanes with knobs
    return (
      <svg viewBox="0 0 260 80" className="h-[90px] w-full" aria-hidden>
        {[0, 1, 2].map((j) => (
          <g key={j}>
            <VsPath d={`M22 ${14 + j * 26}h216`} c="#315b4d" w={3} />
            <circle cx={[90, 183, 123][j]} cy={14 + j * 26} r="7" fill={MINT} />
          </g>
        ))}
      </svg>
    );
  }
  // export: waveform + download arrow
  return (
    <svg viewBox="0 0 260 80" className="h-[90px] w-full" aria-hidden>
      <VsBars x={20} y={40} w={75} n={17} h={26} c={MINT} k={1} />
      <VsPath d="M116 40h36m-10 -9 10 9-10 9M180 8h35l17 17v47h-52zM215 8v18h17M206 33v23m-8 -8 8 8 8-8" c={MINT} w={2} />
    </svg>
  );
}

const FEATURES = [
  { t: "Separate", b: "Split a conversation by speaker or a song into its musical parts." },
  { t: "Fine-tune", b: "Solo a voice, mute the drums or adjust the balance between tracks." },
  { t: "Export", b: "Keep an isolated part or download your custom mix as a WAV file." },
];

export function FeaturesRef() {
  return (
    <section id="features" className="scroll-mt-20 py-16 lg:py-20">
      <div className={`${wrap} grid gap-5 md:grid-cols-3`}>
        {FEATURES.map((f, i) => (
          <article key={f.t} className="rounded-[20px] border border-[#20352e] bg-[#0c1814] p-7">
            <FeatureArt i={i} />
            <h3 className="mt-4 text-[23px] font-bold tracking-[-0.03em]">{f.t}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-[#a7b9b1]">{f.b}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

/* ---------- How it works: tinted 2-col, 3 steps ---------- */

const STEPS = [
  { n: "01", t: "Upload your audio", b: "Choose a recording and select speech or music." },
  { n: "02", t: "Separate the mix", b: "AI estimates a track for each supported voice or instrument group." },
  { n: "03", t: "Listen and download", b: "Compare with the original, balance the tracks and export." },
];

export function HowRef() {
  return (
    <div className="border-y border-[#20352e] bg-[#091410]">
      <section id="how" className="scroll-mt-20 py-16 lg:py-24">
        <div className={`${wrap} grid items-center gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-[9%]`}>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#61f6b7]">How it works</p>
            <h2 className="mt-2 text-[clamp(30px,3.2vw,48px)] font-bold leading-[1.05] tracking-[-0.04em]">
              One recording.<br /><em className="not-italic text-[#61f6b7]">Separate tracks.</em>
            </h2>
            <p className="mt-4 text-[#a7b9b1]">Choose the sound you want to keep.</p>
          </div>
          <div>
            {STEPS.map((s) => (
              <div key={s.n} className="flex gap-6 border-b border-[#20352e] py-6 last:border-0">
                <em className="font-mono text-[15px] text-[#61f6b7]">{s.n}</em>
                <div>
                  <h3 className="text-[20px] font-bold tracking-[-0.02em]">{s.t}</h3>
                  <p className="mt-1.5 text-[15px] text-[#a7b9b1]">{s.b}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

/* ---------- Use cases ---------- */

const CASES = [
  { t: "Podcasts", b: "Balance two speakers in an interview.",
    d: "M9 4a4 4 0 0 1 8 0v8a4 4 0 0 1-8 0ZM5 12a8 8 0 0 0 16 0M13 20v4M9 24h8" },
  { t: "Music practice", b: "Mute the drums and play along.",
    d: "M9 18V5l13-3v13M9 18a4 3 0 1 1-8 0a4 3 0 1 1 8 0M22 15a4 3 0 1 1-8 0a4 3 0 1 1 8 0" },
  { t: "Video editing", b: "Adjust dialogue before the final cut.",
    d: "M2 5h14v15H2zM16 10l8-4v13l-8-4z" },
  { t: "Research", b: "Review one speaker at a time.",
    d: "M3 3h14v9M3 3v20h10M7 8h6M7 12h4M20 17a4 4 0 1 1-8 0a4 4 0 1 1 8 0M19 20l5 5" },
];

export function UsesRef() {
  return (
    <section id="uses" className="scroll-mt-20 py-16 lg:py-20">
      <div className={wrap}>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#61f6b7]">Use cases</p>
        <h2 className="mt-2 text-[clamp(28px,3vw,44px)] font-bold tracking-[-0.04em]">What are you working on?</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CASES.map((c) => (
            <article key={c.t} className="rounded-[20px] border border-[#20352e] bg-[#0c1814] p-6">
              <svg viewBox="-2 -2 30 30" className="h-9 w-9" aria-hidden>
                <VsPath d={c.d} c={MINT} w={1.7} />
              </svg>
              <h3 className="mt-4 text-xl font-bold tracking-[-0.02em]">{c.t}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#a7b9b1]">{c.b}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------- Trust strip ---------- */

export function TrustRef() {
  return (
    <div className={`${wrap} flex flex-wrap items-center justify-between gap-5 border-t border-[#20352e] py-8`}>
      <div>
        <h3 className="text-xl font-bold tracking-[-0.02em]">
          <em className="not-italic text-[#61f6b7]">No install</em> needed.
        </h3>
        <p className="mt-1 text-sm text-[#a7b9b1]">
          The samples play in your browser. Your own recordings are processed on our servers — no setup required.
        </p>
      </div>
      <a href="#demo" className="text-sm font-semibold text-[#61f6b7] transition hover:brightness-125">
        Try it →
      </a>
    </div>
  );
}

/* ---------- CTA ---------- */

export function CtaRef() {
  return (
    <div className="relative overflow-hidden border-t border-[#20352e]">
      <div className={`${wrap} relative py-20 text-center`}>
        <h2 className="text-[clamp(34px,4vw,58px)] font-bold leading-[1.05] tracking-[-0.05em]">
          Find your <em className="not-italic text-[#61f6b7]">sound.</em>
        </h2>
        <Link to="/register"
          className="mt-8 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#89f9c7] to-[#42e69e] px-7 py-4 text-base font-semibold text-[#042117] transition hover:-translate-y-0.5 hover:shadow-[0_5px_32px_#37f3ab24]">
          Get started <span aria-hidden>→</span>
        </Link>
      </div>
      <svg viewBox="0 0 1440 160" preserveAspectRatio="none" aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-0 h-24 w-full opacity-60">
        {Array.from({ length: 38 }, (_, i) => (
          <VsPath key={i}
            d={`M-30 ${45 + i * 2} C220 ${270 - i * 5} 320 ${25 + i * 4} 565 119 S845 ${55 + i * 5} 1040 118 S1310 ${180 - i * 5} 1500 ${16 + i * 2}`}
            c={MINT} w={0.95} a={i % 10 ? 0.08 : 0.33} />
        ))}
      </svg>
    </div>
  );
}
