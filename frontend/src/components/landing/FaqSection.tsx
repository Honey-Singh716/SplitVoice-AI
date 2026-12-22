import { useState } from "react";
import { ChevronDown } from "lucide-react";
import Reveal from "./Reveal";

const FAQS = [
  {
    q: "What is voice separation?",
    a: "Voice separation (source separation) takes a mixed audio recording and reconstructs the individual sound sources — in our case, one waveform per speaker. It's different from diarization, which only labels who spoke when.",
  },
  {
    q: "Can I separate two people speaking simultaneously?",
    a: "Yes — that's the core use case. The current speech model (SepFormer) separates up to 2 speakers at 8 kHz bandwidth. Requests for more speakers are clamped to what the model supports, and the limit is shown before processing.",
  },
  {
    q: "Can I separate vocals, drums and bass from a song?",
    a: "Yes — music mode uses Demucs to produce four stems: Vocals, Drums, Bass and Other instruments, each downloadable and previewable in the workspace.",
  },
  {
    q: "Can it separate guitar and piano independently?",
    a: "Not with the current model. Guitar and piano share the 'Other instruments' stem. Dedicated per-instrument models exist but aren't integrated yet — we won't display stems we can't actually produce.",
  },
  {
    q: "Can I separate individual singers?",
    a: "Not reliably — and we won't pretend otherwise. Available music models separate vocals from instruments, not singer-from-singer. Per-singer research models exist but their weights aren't public. Singing mode is labeled experimental.",
  },
  {
    q: "Which audio formats are supported?",
    a: "WAV, MP3, FLAC, OGG, M4A, AAC and OPUS — validated by content, not just extension. Server-side limits (default ~500 MB, ~1 hour) apply and are shown before upload.",
  },
  {
    q: "How long does processing take?",
    a: "It depends on audio length and server capacity — separation is real compute, not instant. There's no fabricated ETA; the job page shows live progress reported by the processing service as it actually runs.",
  },
  {
    q: "Are my files stored? Where?",
    a: "Uploads live in private Supabase Storage buckets, reachable only via short-lived signed URLs. Inference runs on our backend workers — your audio is processed server-side and only the separated tracks are stored as results. You can delete assets, jobs and projects anytime.",
  },
  {
    q: "Can I download individual speaker tracks?",
    a: "Yes — every separated source is a real WAV file you can preview, rename, solo/mute in the workspace, and download individually or as a combined WAV/MP3 mixdown.",
  },
  {
    q: "Is there a file size limit?",
    a: "Yes — enforced server-side and configurable. The default is 500 MB / ~1 hour of audio; actual limits are exposed via the public config endpoint and shown in the upload UI before you upload.",
  },
  {
    q: "Do I need a GPU?",
    a: "No. The target hardware profile is a Windows PC with 8 GB RAM running CPU inference. Large models like Demucs (~6 GB) are opt-in and labeled with their real memory cost.",
  },
];

export default function FaqSection() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section id="faq" className="scroll-mt-20 border-t border-ink-800">
      <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:py-28">
        <Reveal>
          <div className="text-center">
            <p className="text-2xs font-semibold uppercase tracking-widest text-accent-400">FAQ</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Questions, answered honestly.
            </h2>
          </div>
        </Reveal>

        <div className="mt-10 space-y-3">
          {FAQS.map((f, i) => {
            const isOpen = open === i;
            return (
              <Reveal key={f.q} delay={i * 40}>
                <div className={`card overflow-hidden transition-colors ${isOpen ? "border-accent-700/40" : ""}`}>
                  <button
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                    onClick={() => setOpen(isOpen ? null : i)}
                    aria-expanded={isOpen}
                  >
                    <span className="font-medium text-mist-100">{f.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-mist-500 transition-transform duration-200 ${isOpen ? "rotate-180 text-accent-400" : ""}`}
                      aria-hidden
                    />
                  </button>
                  {isOpen && (
                    <p className="border-t border-ink-800 px-5 py-4 text-sm leading-6 text-mist-400">
                      {f.a}
                    </p>
                  )}
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
