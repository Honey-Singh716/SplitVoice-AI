import { useEffect, useRef } from "react";

/** Two-ribbon speaker illustration for auth pages — ported from the approved
 *  VoiceSplit-Auth.html reference. Two intertwined curve bundles separate into
 *  mint (Speaker 01) and amber (Speaker 02). Silent, non-interactive, pauses
 *  off-screen and renders statically under prefers-reduced-motion. */

const MINT = "#57ffc0";
const AMBER = "#ffbb72";

export default function AuthRibbons({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const g = canvas.getContext("2d");
    if (!g) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let visible = false;

    function paint(ms: number) {
      const t = ms * 0.00062;
      g!.clearRect(0, 0, 880, 400);
      for (const k of [-1, 1] as const) {
        g!.strokeStyle = k < 0 ? MINT : AMBER;
        for (let i = 0; i < 48; i++) {
          g!.beginPath();
          for (let x = 0; x <= 880; x += 3) {
            const u = x / 880;
            const f = Math.max(0, Math.min(1, (u - 0.26) * 2.4));
            const a = i / 47;
            const v = u * 19 - t * 2 + k * 1.8;
            const y =
              200 + k * 93 * f * f * (3 - 2 * f) +
              (14 + 41 * Math.pow(Math.sin(u * 8 - t * 0.8 + k), 2)) *
                Math.sin(v + a * 2.6) * (1 - a * 0.7) +
              17 * Math.sin(v * 0.57 + a * 4 + k) +
              6 * Math.cos(2 * v + a * 3);
            g!.lineTo(x, y);
          }
          g!.globalAlpha = i % 12 === 0 ? 0.76 : 0.22;
          g!.lineWidth = i % 12 === 0 ? 1.55 : 0.7;
          g!.stroke();
        }
      }
      g!.globalAlpha = 1;
    }

    const frame = (ms: number) => { paint(ms); raf = requestAnimationFrame(frame); };
    function refresh() {
      cancelAnimationFrame(raf);
      if (visible && !reduced.matches && !document.hidden) frame(performance.now());
      else paint(1200);
    }
    const resize = () => {
      canvas!.width = 1760; canvas!.height = 800;
      g!.setTransform(2, 0, 0, 2, 0, 0);
      refresh();
    };
    const ro = new ResizeObserver(refresh);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; refresh(); });
    ro.observe(canvas); io.observe(canvas);
    reduced.addEventListener("change", refresh);
    document.addEventListener("visibilitychange", refresh);
    resize();

    return () => {
      ro.disconnect(); io.disconnect();
      cancelAnimationFrame(raf);
      reduced.removeEventListener("change", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  return (
    <div className={`relative ${className}`}>
      <canvas
        ref={ref}
        aria-hidden="true"
        style={{ display: "block", width: "100%", aspectRatio: "2.2" }}
      />
      <span className="pointer-events-none absolute right-[9%] top-[3%] text-[13px] font-medium text-accent-300">
        Speaker 01
      </span>
      <span className="pointer-events-none absolute bottom-[10%] right-[9%] text-[13px] font-medium text-[#ffca84]">
        Speaker 02
      </span>
    </div>
  );
}
