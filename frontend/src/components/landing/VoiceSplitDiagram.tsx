import { useEffect, useRef } from "react";

/** VoiceSplit hero diagram — ported from the approved voicesplit.js reference.
 *  One mixed waveform → processing hub → four separated stems.
 *  Canvas-driven, loops a 4s timeline, pauses off-screen, static under
 *  prefers-reduced-motion. Purely illustrative — no audio, no fake progress. */

const COLORS = ["#54ffbb", "#72adff", "#c791ff", "#ffc071"];
const MINT = "#54ffbb";
const TAU = Math.PI * 2;

// Path2D icon set: mic, drums, bass (stringed), keys/other
const ICONS = [
  "M-6 -6a6 6 0 0 1 12 0V1a6 6 0 0 1-12 0ZM-10 0a10 10 0 0 0 20 0M0 10v5m-5 0h10M-6 -5h4m-4 4h4",
  "M-13 -4Q0 3 13 -4V8Q0 15 -13 8ZM-13 -4Q0 -11 13 -4M-12 -3l6 13L0 -1l6 11 6 -13M-12 -14l10 10M12 -14L2 -4",
  "M2 -5L11 -14l3 3L5 -2Q8 4 2 5C-1 5 0 15 -9 12Q-17 8 -12 2C-9 -1 -6 1 -5 -3Q-4 -8 2 -5ZM-2 2a2 2 0 1 1-4 0 2 2 0 1 1 4 0M-10 5l4 4",
  "M-14 -10H14V10H-14ZM-7 -10v20M0 -10v20M7 -10v20M-9 -10v11h3v-11M5 -10v11h3v-11",
].map((d) => new Path2D(d));

const LABELS = ["Vocals", "Drums", "Bass", "Other"];

export default function VoiceSplitDiagram({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const g = c.getContext("2d");
    if (!g) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let visible = false;

    function line(p: Path2D, col: string | CanvasGradient, w = 1, blur = 0, a = 1) {
      g!.globalAlpha = a;
      g!.strokeStyle = col;
      g!.lineWidth = w;
      if (typeof col === "string") g!.shadowColor = col;
      g!.shadowBlur = blur * g!.getTransform().a;
      g!.stroke(p);
      g!.shadowBlur = 0;
      g!.globalAlpha = 1;
    }
    const dot = (x: number, y: number, r: number, col: string | CanvasGradient, a = 1) => {
      g!.globalAlpha = a; g!.fillStyle = col;
      g!.beginPath(); g!.arc(x, y, r, 0, TAU); g!.fill(); g!.globalAlpha = 1;
    };
    const halo = (x: number, y: number, r: number, col: string, a: number) => {
      const f = g!.createRadialGradient(x, y, 0, x, y, r);
      f.addColorStop(0, col); f.addColorStop(1, col + "00");
      dot(x, y, r, f, a);
    };

    function paint(sec: number) {
      const small = c!.clientWidth < 580;
      const W = small ? 540 : 920, H = small ? 388 : 460;
      const s = c!.width / W;
      g!.setTransform(s, 0, 0, s, 0, 0);
      g!.clearRect(0, 0, W, H);
      g!.lineCap = "round"; g!.lineJoin = "round";

      const t = sec % 4, phase = t * TAU;
      const X = small ? 196 : 365, Y = H / 2;
      const R = small ? 39 : 68, B = small ? 286 : 538, A = small ? 124 : 208;
      const pulse = (u: number, w: number) => Math.exp(-(((t - u) / w) ** 2));
      const hit = pulse(1.46, 0.23);

      halo(X, Y, R * 3.6, MINT, 0.16 + 0.09 * hit);
      for (let i = 1; i < 240; i++) {
        const x = Math.sin(i * 43) * R * 3, y = Math.cos(i * 79) * R * 3;
        dot(X + x, Y + y, i % 6 ? 0.7 : 1.3, MINT,
          (0.25 + 0.2 * Math.sin(i + phase)) * Math.max(0, 1 - Math.hypot(x, y) / (R * 3)));
      }

      const card = (x: number, y: number, w: number, h: number, col: string, lit: number) => {
        const p = new Path2D();
        p.roundRect(x, y, w, h, small ? 14 : 20);
        const f = g!.createLinearGradient(x, y, x + w, y + h);
        f.addColorStop(0, "#0c2022"); f.addColorStop(1, "#041113");
        g!.fillStyle = f; g!.fill(p);
        line(p, col, 1.2, 10 * lit, 0.32 + 0.62 * lit);
      };
      const label = (str: string, x: number, y: number) => {
        g!.font = `600 ${small ? 17 : 18}px Inter, system-ui, sans-serif`;
        g!.fillStyle = "#f6ffff"; g!.textBaseline = "middle";
        g!.fillText(str, x, y);
      };
      const wave = (x: number, y: number, w: number, h: number, k: number, col: string | CanvasGradient, progress: number) => {
        const n = Math.floor(w / (small ? 4 : 5));
        for (let i = 0; i < n; i++) {
          const u = (i + 0.5) / n, q = u * 7 - k;
          let env = 0.23 + 0.77 * Math.pow(Math.sin(q * 1.3), 2);
          const amp = 0.55 + 0.45 * Math.sin(i * 23 + k * 3 + phase * 3);
          if (k === 1) env = i % 7 < 2 ? 1 : 0.24;       // drums: sharp transients
          if (k === 3) env = 0.5 + 0.5 * Math.cos(q * 2); // other: distinct envelope
          const glow = Math.exp(-(((progress - u) / 0.16) ** 2));
          const v = 1 + h * Math.sin(Math.PI * u) ** 0.6 * env * (0.35 + 0.65 * amp) * (0.76 + 0.5 * glow);
          const p = new Path2D();
          p.moveTo(x + w * u, y - v); p.lineTo(x + w * u, y + v);
          line(p, col as string, small ? 2.5 : 3, 0, 0.78 + 0.22 * glow);
        }
        if (progress > 0 && progress < 1)
          halo(x + w * progress, y, h * 1.5, k < 0 ? MINT : (col as string), 0.32 * Math.sin(progress * Math.PI));
      };
      const stream = (x: number, y: number, end: number, z: number, col: string, u: number) => {
        const d = (end - x) * 0.55;
        const p = new Path2D();
        p.moveTo(x, y); p.bezierCurveTo(x + d, y, end - d, z, end, z);
        line(p, col, 5, 12, 0.12); line(p, col, 1.45, 4, 0.75);
        for (let i = 26; i >= 0; i--) {
          const a = u - i * 0.009;
          if (a < 0 || a > 1) continue;
          const b = 1 - a;
          const l = x * b ** 3 + 3 * (x + d) * b * b * a + 3 * (end - d) * b * a * a + end * a ** 3;
          const m = y + (z - y) * a * a * (3 - 2 * a);
          dot(l, m, 2.6 - i * 0.08, col, 1 - i / 27);
          if (!i) { halo(l, m, 17, col, 0.85); dot(l, m, 2, "white"); }
        }
      };

      const grad = g!.createLinearGradient(18, 0, A, 0);
      [MINT, "#52dcff", "#958dff", "#d990ff"].forEach((v, i) => grad.addColorStop(i / 3, v));
      const h = small ? 110 : 162;
      card(6, Y - h / 2, A - 6, h, MINT, pulse(0.46, 0.34));
      g!.textAlign = "center";
      label(small ? "Original" : "Original Audio", (A + 6) / 2, Y - h * 0.29);
      g!.textAlign = "left";
      wave(16, Y + 13, A - 24, h * 0.23, -1, grad, t / 0.78);
      for (let j = -1; j <= 1; j++)
        stream(A, Y + 13 + j * 10, X - R * 0.87, Y + j * 12,
          ["#74ffdc", "#9cecff", "#c9a1ff"][j + 1], (t - 0.75) / 0.66);

      COLORS.forEach((col, k) => {
        const y = Y + (k - 1.5) * (small ? 92 : 104);
        const delay = k * 0.075, lit = pulse(2.46 + delay, 0.24);
        stream(X + R * 0.8, Y + (k - 1.5) * R * 0.33, B, y, col, (t - 1.61 - delay) / 0.85);
        card(B, y - (small ? 38 : 42), W - B - 7, small ? 76 : 84, col, lit);
        dot(B, y, 2.6, col); halo(B + 43, y, 39, col, 0.13 + lit * 0.18);
        g!.save();
        g!.translate(B + (small ? 26 : 45), y);
        if (!small) g!.scale(1.22, 1.22);
        line(ICONS[k], col, 2, 6);
        g!.restore();
        label(LABELS[k], B + (small ? 48 : 86), y + 1);
        const start = B + (small ? 112 : 172);
        wave(start, y, W - start - 25, 26, k, col, (t - 2.46 - delay) / 1.12);
      });

      halo(X, Y, R * 1.85, MINT, 0.42 + 0.38 * hit);
      dot(X, Y, R, "#001110");
      const ring = new Path2D(); ring.arc(X, Y, R, 0, TAU);
      line(ring, "#91ffdc", 2.4, 14);
      if (t > 1.36 && t < 2.16) {
        const f = (t - 1.36) / 0.8, p = new Path2D();
        p.arc(X, Y, R * (1 + 0.52 * f), 0, TAU);
        line(p, MINT, 1.6, 6, (1 - f) * 0.8);
      }
      for (let i = -3; i <= 3; i++) {
        const l = R * (0.55 - 0.129 * Math.abs(i)) * (0.8 + 0.18 * Math.cos(i * 2 + phase * 4) + 0.22 * hit);
        const x = X + i * R * 0.17, p = new Path2D();
        p.moveTo(x, Y - l); p.lineTo(x, Y + l);
        line(p, MINT, R * 0.087, 8);
      }
    }

    function frame(ms: number) { paint(ms / 1000); raf = requestAnimationFrame(frame); }
    function refresh() {
      cancelAnimationFrame(raf);
      if (visible && !reduced.matches && !document.hidden) frame(performance.now());
      else paint(2.12);
    }
    const resize = () => {
      const width = c!.clientWidth;
      c!.width = Math.max(1, Math.round(width * Math.min(window.devicePixelRatio || 1, 2)));
      c!.height = Math.round(c!.width * (width < 580 ? 388 / 540 : 0.5));
      refresh();
    };
    const ro = new ResizeObserver(resize);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; refresh(); });
    ro.observe(c); io.observe(c);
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
    <canvas
      ref={ref}
      className={className}
      style={{ display: "block", width: "100%", height: "auto" }}
      role="img"
      aria-label="A mixed recording splits into separate audio tracks: vocals, drums, bass and other instruments."
    />
  );
}
