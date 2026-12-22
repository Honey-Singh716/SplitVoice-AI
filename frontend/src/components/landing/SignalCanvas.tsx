import { useEffect, useRef } from "react";

/** Flowing multi-layer waveform field rendered on <canvas>.
 *  Lightweight: ~3 sine layers, rAF-throttled, pauses off-screen,
 *  renders a single static frame under prefers-reduced-motion. */
export default function SignalCanvas({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let running = false;
    let t = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const { clientWidth: w, clientHeight: h } = canvas;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const layers = [
      { amp: 0.16, freq: 0.012, speed: 0.00042, y: 0.30, color: "46,203,138", alpha: 0.16 },
      { amp: 0.11, freq: 0.02, speed: -0.0003, y: 0.50, color: "154,166,158", alpha: 0.10 },
      { amp: 0.07, freq: 0.03, speed: 0.00055, y: 0.70, color: "46,203,138", alpha: 0.08 },
    ];

    const draw = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);
      for (const L of layers) {
        ctx.beginPath();
        const baseY = h * L.y;
        for (let x = 0; x <= w; x += 4) {
          const y =
            baseY +
            Math.sin(x * L.freq + t * L.speed * 1000) * h * L.amp +
            Math.sin(x * L.freq * 2.7 + t * L.speed * 1400) * h * L.amp * 0.35;
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(${L.color},${L.alpha})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    };

    const loop = () => {
      t += 16;
      draw();
      raf = requestAnimationFrame(loop);
    };

    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !reduced) {
        if (!running) { running = true; raf = requestAnimationFrame(loop); }
      } else if (running) {
        running = false;
        cancelAnimationFrame(raf);
      }
    });
    io.observe(canvas);

    if (reduced) draw(); // single static frame

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      className={`pointer-events-none h-full w-full ${className}`}
      aria-hidden="true"
    />
  );
}
