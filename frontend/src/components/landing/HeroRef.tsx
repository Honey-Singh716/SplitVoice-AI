import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { MINT, PALETTE, VsBars, VsPath, VsRay, WaveBand } from "./ref-ui";

const ICONS = [
  "M-6 -9a6 6 0 0 1 12 0V1a6 6 0 0 1-12 0ZM-10 0a10 10 0 0 0 20 0M0 10v5m-5 0h10",
  "M-13 -4Q0 3 13 -4V8Q0 15 -13 8ZM-13 -4Q0 -11 13 -4M-12 -3l6 13L0 -1l6 11 6 -13M-12 -14l10 10M12 -14L2 -4",
  "M-6 8V-10L10 -14V4M-6 8a5 4 0 1 1-10 0a5 4 0 1 1 10 0M10 4a5 4 0 1 1-10 0a5 4 0 1 1 10 0",
  "M-13 7v-14M-7 12v-24M0 5v-10M7 14v-28M13 6v-12",
];
const STEM_LABELS = ["Vocals", "Drums", "Bass", "Other"];

/** Hero separation diagram — ported from reference hero() SVG generator.
 *  Original mix → processing hub → Vocals/Drums/Bass/Other stems. */
function HeroDiagram() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [mobile, setMobile] = useState(false);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setMobile(el.clientWidth < 550));
    ro.observe(el);
    setMobile(el.clientWidth < 550);
    return () => ro.disconnect();
  }, []);

  const sin = Math.sin;
  const W = mobile ? 500 : 870;
  const X = mobile ? 155 : 328;
  const R = mobile ? 36 : 62, B = mobile ? 231 : 500, A = mobile ? 94 : 192;
  const gid = useRef(`vg${Math.random().toString(36).slice(2, 8)}`).current;

  const box = (x: number, y: number, w: number, h: number, c: string) => (
    <rect key={`b${x}${y}`} x={x} y={y} width={w} height={h} rx="17"
      fill={`url(#${gid}-panel)`} stroke={c} strokeOpacity=".36" />
  );
  const txt = (x: number, y: number, v: string, size: number) => (
    <text key={`t${x}${y}`} x={x} y={y} fill="#f4fff9" fontSize={size} fontWeight="600">{v}</text>
  );

  return (
    <div ref={wrapRef} className="w-full" role="img"
      aria-label="One recording flows through VoiceSplit into vocals, drums, bass and other instruments.">
      <svg viewBox={`0 0 ${W} 400`} className="block h-auto w-full">
        <defs>
          <radialGradient id={`${gid}-halo`}>
            <stop stopColor="#23ffae" stopOpacity=".48" />
            <stop offset="1" stopColor="#09db97" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${gid}-tone`}>
            <stop stopColor={MINT} /><stop offset=".55" stopColor="#66ccff" /><stop offset="1" stopColor="#bf8cff" />
          </linearGradient>
          <linearGradient id={`${gid}-panel`} x2="1" y2="1">
            <stop stopColor="#112821" /><stop offset="1" stopColor="#08130f" />
          </linearGradient>
        </defs>
        <circle cx={X} cy="200" r={R * 2.5} fill={`url(#${gid}-halo)`} />
        {Array.from({ length: 120 }, (_, i) => (
          <circle key={i} cx={X + sin(i * 4) * R * 1.9} cy={200 + sin(i * 23) * 140}
            r=".95" fill={MINT} opacity={0.24 + 0.18 * sin(i)} />
        ))}
        {box(2, 133, A - 2, 134, MINT)}
        {txt(mobile ? 15 : 35, 167, mobile ? "Mix" : "Original audio", mobile ? 21 : 18)}
        <VsBars x={12} y={215} w={A - 19} n={mobile ? 15 : 33} h={37} c={`url(#${gid}-tone)`} k={2} />
        {[-1, 0, 1].map((n) => (
          <VsRay key={n}
            d={`M${A} ${215 + n * 9} Q${X - R - 13} ${215 + n * 9} ${X} ${188 + n * 12}`}
            c={[MINT, "#a3eaff", "#c6aaff"][n + 1]} delay={0} />
        ))}
        {PALETTE.map((c, i) => {
          const y = 53 + 98 * i;
          const mid = (B + X + R) / 2;
          const start = B + (mobile ? 136 : 163);
          return (
            <g key={c}>
              <VsRay d={`M${X} ${200 + (i - 1.5) * 10} C${mid} 200 ${mid} ${y} ${B} ${y}`}
                c={c} delay={0.84 + i * 0.11} />
              {box(B, y - 39, W - B - 4, 78, c)}
              <g transform={`translate(${B + (mobile ? 26 : 36)} ${y})`}>
                <VsPath d={ICONS[i]} c={c} w={2.4} />
              </g>
              {txt(B + (mobile ? 51 : 69), y + 7, STEM_LABELS[i], mobile ? 20 : 18)}
              <VsBars x={start} y={y} w={W - start - 21} n={mobile ? 23 : 37} h={25} c={c} k={i} />
            </g>
          );
        })}
        <circle cx={X} cy="200" r={R} fill="#021410" stroke="#88ffce" strokeWidth="2.5" className="vs-hub" />
        {Array.from({ length: 7 }, (_, i) => {
          const h = R * (0.55 - Math.abs(3 - i) * 0.13);
          return (
            <rect key={i}
              x={X + (i - 3) * R * 0.185 - R * 0.045} y={200 - h}
              width={R * 0.09} height={2 * h} rx="3" fill={MINT} className="vs-bar"
              style={{ "--lag": `-${i * 0.23}s` } as React.CSSProperties} />
          );
        })}
      </svg>
    </div>
  );
}

/** Reference hero — copy left, animated separation diagram right, wave band. */
export default function HeroRef() {
  return (
    <section id="home" className="relative overflow-hidden border-b border-[#20352e]"
      style={{ background: "radial-gradient(ellipse at 68% 47%, #0a2b21 0, transparent 49%), linear-gradient(#050d0a, #04100d)" }}>
      <div className="pointer-events-none absolute inset-0 opacity-70" aria-hidden
        style={{
          backgroundImage: "radial-gradient(#73fad12c .85px, transparent 1px)",
          backgroundSize: "20px 20px",
          maskImage: "radial-gradient(ellipse at 70% 50%, black, transparent 60%)",
          WebkitMaskImage: "radial-gradient(ellipse at 70% 50%, black, transparent 60%)",
        }} />
      <div className="relative mx-auto grid min-h-[clamp(480px,46vw,725px)] w-[min(89%,1280px)] items-center gap-10 px-0 py-16 lg:grid-cols-[43%_57%] lg:py-24">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-[#285542] bg-[#0c2119] px-3.5 py-1.5 text-[13px] font-medium tracking-wide text-[#61f6b7]">
            <span className="h-[7px] w-[7px] rounded-full bg-[#61f6b7] shadow-[0_0_10px_#69f8ae88]" />
            AI audio separation
          </span>
          <h1 className="mt-6 text-[clamp(44px,5.2vw,80px)] font-extrabold leading-[1.05] tracking-[-0.055em]">
            Every Sound<br />Has a <em className="not-italic text-[#61f6b7]">Story.</em>
          </h1>
          <p className="mt-5 max-w-md text-[clamp(16px,1.3vw,20px)] leading-relaxed text-[#a7b9b1]">
            Separate overlapping voices, isolate vocals and turn a song into individual tracks.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/register" className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#89f9c7] to-[#42e69e] px-6 py-3.5 text-[15px] font-semibold text-[#042117] transition hover:-translate-y-0.5 hover:shadow-[0_5px_32px_#37f3ab24]">
              Start separating <span aria-hidden>→</span>
            </Link>
            <a href="#demo" className="inline-flex items-center gap-2 rounded-xl border border-[#395448] bg-[#09140f] px-6 py-3.5 text-[15px] font-semibold transition hover:text-[#61f6b7]">
              <span aria-hidden>▷</span>&nbsp;Try live demo
            </a>
          </div>
        </div>
        <HeroDiagram />
      </div>
      <WaveBand className="pointer-events-none absolute bottom-0 left-0 z-0 h-[23%] w-full opacity-90" />
    </section>
  );
}
