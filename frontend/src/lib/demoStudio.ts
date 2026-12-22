/** Client-side demo audio for the landing-page studio.
 *  Speech stems are real WAV files in /public/samples; music stems are
 *  synthesized here (same recipes as the approved reference). Everything is
 *  clearly labeled "synthesized demonstration" — no fake AI output. */

export const DEMO_RATE = 16000;
export const DEMO_SECONDS = 8;
export const DEMO_LENGTH = DEMO_RATE * DEMO_SECONDS;

export const SPEECH_URLS = [
  "/samples/demo-speaker-1.wav",
  "/samples/demo-speaker-2.wav",
];

export interface StemDef {
  id: string;
  label: string;
  color: string;
}

export const SPEECH_STEMS: StemDef[] = [
  { id: "spk1", label: "Speaker 01", color: "#61f6b7" },
  { id: "spk2", label: "Speaker 02", color: "#ffc177" },
];

export const MUSIC_STEMS: StemDef[] = [
  { id: "lead", label: "Lead", color: "#61f6b7" },
  { id: "drums", label: "Drums", color: "#79b7ff" },
  { id: "bass", label: "Bass", color: "#bd9aff" },
  { id: "keys", label: "Keys", color: "#ffc177" },
];

/** Synthesized music stems — ported from the reference demo. */
export function synthMusicStem(j: number): Float32Array<ArrayBuffer> {
  const out = new Float32Array(DEMO_LENGTH);
  for (let n = 0; n < DEMO_LENGTH; n++) {
    const t = n / DEMO_RATE;
    const u = t % 0.5;
    const v = t % 2;
    const w = Math.PI * 2;
    const r = [130.81, 110, 87.31, 98][Math.floor(t / 2)];
    let y = 0;
    if (j === 1) {
      // drums: kick + hat
      y = 0.28 * Math.sin(w * (52 * u + 1.5 * (1 - Math.exp(-60 * u)))) * Math.exp(-14 * u)
        + 0.046 * Math.sin(n * n) * Math.exp(-44 * (t % 0.25));
    } else if (j === 2) {
      // bass
      y = 0.19 * Math.sin(w * r * u) * Math.exp(-3 * u);
    } else if (j === 0) {
      // lead melody
      const seq = [4, 6, 5, 3, 4, 5, 6, 8];
      y = 0.18 * Math.sin(w * r * seq[Math.floor(t * 2) % 8] * u)
        * Math.exp(-7 * u) * Math.min(1, u * 140);
    } else {
      // keys/harmony
      y = (Math.sin(w * 2 * r * v) + Math.sin(w * 3 * r * v)) * 0.085
        * Math.min(1, v * 6) * Math.min(1, 8 - 4 * v);
    }
    out[n] = y;
  }
  return out;
}

/** Encode mixed Float32 mono audio to a 16-bit PCM WAV blob. */
export function encodeWav(mix: Float32Array, rate = DEMO_RATE): Blob {
  const n = mix.length;
  const buf = new ArrayBuffer(44 + 2 * n);
  const v = new DataView(buf);
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, "RIFF"); str(8, "WAVE"); str(12, "fmt "); str(36, "data");
  v.setUint32(4, 36 + 2 * n, true);
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  v.setUint32(40, 2 * n, true);
  for (let i = 0; i < n; i++) {
    const y = Math.max(-1, Math.min(1, mix[i]));
    v.setInt16(44 + 2 * i, 32767 * y, true);
  }
  return new Blob([buf], { type: "audio/wav" });
}

/** Extract mono Float32 channel data from an AudioBuffer (for WAV export). */
export function bufferToMono(buf: AudioBuffer): Float32Array<ArrayBuffer> {
  const out = new Float32Array(buf.length);
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < buf.length; i++) out[i] += d[i] / buf.numberOfChannels;
  }
  return out;
}

/** Compute `count` peak buckets for waveform rendering. */
export function peaksFrom(data: Float32Array | number[], count = 420): number[] {
  const n = data.length;
  const out: number[] = [];
  for (let j = 0; j < count; j++) {
    let h = 0;
    const from = Math.floor((j * n) / count);
    const to = Math.floor(((j + 1) * n) / count);
    for (let k = from; k < to; k++) {
      const v = Math.abs(data[k] ?? 0);
      if (v > h) h = v;
    }
    out.push(h);
  }
  const max = Math.max(...out, 0.001);
  return out.map((v) => v / max);
}
