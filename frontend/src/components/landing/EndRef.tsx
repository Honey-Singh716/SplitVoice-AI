import { Link } from "react-router-dom";

const wrap = "mx-auto w-[min(89%,1280px)]";

/* ---------- Pricing + FAQ (reference 2-col layout) ---------- */

const FAQS = [
  {
    q: "Can I try it with my own file?",
    a: "Yes — sign up, upload your recording and the AI separates it server-side. The demo above uses prepared samples so you can try the controls instantly.",
  },
  {
    q: "Are the demo results live AI output?",
    a: "No — the speech stems are a prepared two-speaker recording and the music stems are synthesized. They demonstrate the mixer controls. Real separation quality depends on your recording and the model.",
  },
  {
    q: "Can I isolate guitar or piano?",
    a: "The four-stem music setup groups them under Other instruments. Independent guitar and piano tracks require a model that supports those outputs — we don't show stems we can't produce.",
  },
  {
    q: "How do I download just one track?",
    a: "Press S beside the track to solo it, then choose Download mix. The WAV contains only the audible part. In your own jobs, every stem is also downloadable individually.",
  },
  {
    q: "What does it cost?",
    a: "Free during early access — no card required. Pro and Studio tiers are planned; nothing is paywalled today.",
  },
];

export function PricingFaqRef() {
  return (
    <section id="pricing" className="scroll-mt-20 py-16 lg:py-24">
      <div className={`${wrap} grid items-start gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-[9%]`}>
        <article className="rounded-[20px] border border-[#20352e] bg-[#0c1814] p-8"
          style={{ background: "radial-gradient(ellipse at top right, #174634, transparent 72%), #0c1814" }}>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#61f6b7]">Pricing</p>
          <h2 className="mt-2 text-[clamp(28px,3vw,44px)] font-bold tracking-[-0.04em]">Free to explore.</h2>
          <p className="mt-4 text-[15px] leading-relaxed text-[#a7b9b1]">
            Mix both examples and download your WAV files for free. Processing your own
            recordings happens on our hosted AI — sign up to get started.
          </p>
          <Link to="/register"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#89f9c7] to-[#42e69e] px-6 py-3.5 text-[15px] font-semibold text-[#042117] transition hover:-translate-y-0.5">
            Open sample studio <span aria-hidden>→</span>
          </Link>
        </article>
        <div id="faq">
          <h3 className="text-xl font-bold tracking-[-0.02em]">Common questions</h3>
          <div className="mt-2">
            {FAQS.map((f) => (
              <details key={f.q} className="border-b border-[#20352e] py-5">
                <summary className="cursor-pointer list-none font-semibold text-[#f5f9f7] marker:hidden [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span className="float-right text-[#61f6b7]">+</span>
                </summary>
                <p className="pt-3 text-[15px] leading-relaxed text-[#a7b9b1]">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Footer ---------- */

export function FooterRef() {
  return (
    <footer className={`${wrap} flex flex-wrap items-center justify-between gap-5 border-t border-[#20352e] py-8 text-sm`}>
      <Link to="/" className="flex items-center gap-2.5 text-[17px] font-bold tracking-[-0.03em]">
        <svg viewBox="0 0 36 36" className="h-6 w-6" fill="none" stroke="#64efac" strokeWidth="3.6" strokeLinecap="round" aria-hidden>
          <path d="M3 15v6M9 9v18M15 3v30M21 12v12M27 7v22M33 15v6" />
        </svg>
        VoiceSplit AI
      </Link>
      <div className="flex flex-wrap items-center gap-6 text-[#bfd0c8]">
        <a href="#demo" className="transition hover:text-[#61f6b7]">Demo</a>
        <a href="#how" className="transition hover:text-[#61f6b7]">How it works</a>
        <a href="#faq" className="transition hover:text-[#61f6b7]">FAQ</a>
        <Link to="/privacy" className="transition hover:text-[#61f6b7]">Privacy</Link>
        <Link to="/terms" className="transition hover:text-[#61f6b7]">Terms</Link>
        <Link to="/login" className="transition hover:text-[#61f6b7]">Sign in</Link>
        <a href="#home" className="transition hover:text-[#61f6b7]">Back to top ↑</a>
      </div>
    </footer>
  );
}
