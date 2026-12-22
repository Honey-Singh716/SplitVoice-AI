# Model Research — VoiceSplit AI

Researched 2026-12-22. Licenses verified against official repos/HF model cards.
"Free" means permissive for commercial use; gated/research-only items are flagged.

## 1. Speech separation candidates

| Model | Sources | SR | Size | License | CPU/8GB? | Verdict |
|---|---|---|---|---|---|---|
| **SepFormer-Libri2Mix** (SpeechBrain) | 2 | 8 kHz | ~350 MB | Apache-2.0 (Libri2Mix ⊂ LibriSpeech CC BY 4.0) | Yes, chunked | **SELECTED** — best license+size+quality balance; ~20.6 dB SI-SNRi on Libri2Mix test |
| MossFormer2_SS_16K (Alibaba, ClearerVoice) | 2 | 16 kHz | ~670 MB | Apache-2.0 | Marginal (670 MB + activations) | Strong candidate; heavier download, private-data training mix → keep as alternate |
| SepFormer-WSJ0 (SpeechBrain) | 2–3 | 8 kHz | ~350 MB | Apache-2.0 code, **WSJ0 dataset is non-commercial research-only** | Yes | Rejected — dataset license forbids commercial use |
| Asteroid Conv-TasNet / DPRNN | 2 | 8 kHz | ~10–50 MB | code MIT; checkpoints vary | Yes | Viable lightweight alternate; fewer maintained checkpoints |
| SpeechBrain "sepformer-wham" etc. | 2 | 8 kHz | ~350 MB | varies by dataset | Yes | WHAM noisy-speech variant possible future addition |

**Selected: `speechbrain/sepformer-libri2mix`** — implemented in
`adapters/speech_separator.py`. Honest limits: 2 speakers, 8 kHz bandwidth,
read-speech domain, arbitrary output order.

## 2. Speaker diarization candidates

| Model | License | Access | Notes |
|---|---|---|---|
| **pyannote/speaker-diarization-3.1** | MIT weights, but **gated on HF** (token + accept conditions) | HF_TOKEN required | Industry standard; outputs segments only — never audio |
| pyannote/segmentation-3.0 | MIT, gated | HF_TOKEN | Powerset segmentation, 10 s chunks |
| SpeechBrain diarization recipes | Apache-2.0 | open | Less turnkey; ECAPA embeddings usable standalone |

Diarization is used ONLY for labeling/ordering tracks post-separation.

## 3. Speaker embeddings

| Model | License | Notes |
|---|---|---|
| **speechbrain/spkrec-ecapa-voxceleb** | Apache-2.0 code; VoxCeleb weights — verify data terms for commercial | 192-d embeddings, standard for clustering/verification |

## 4. Music / singing candidates

| Model | What it actually does | License | Per-singer? |
|---|---|---|---|
| Demucs htdemucs | vocals/drums/bass/other stems | MIT | **NO** — vocals stem sums all singers |
| BS-RoFormer / Mel-Band RoFormer | vocals vs instrumental ( karaoke / instrumental ) | code MIT; weights community | **NO** |
| **MedleyVox** (ICASSP'23) | research multi-singer separation | dataset CC-ish; **official weights NOT published** | Intended yes, unavailable |
| Community MedleyVox/BS-RoFormer "duet" ckpts on MVSep (Cyru5 et al.) | 2-singer separation | **unclear/proprietary-ish hosting on mvsep.com** | Maybe — licensing unverifiable → **rejected** |
| SCNet duet models (MVSep) | 2-singer | unclear | Maybe — same licensing problem |

**Honest conclusion:** no freely-licensed, verifiable checkpoint separates
individual singers today. The product ships:
- `demucs-stems` — real stem separation, vocals labeled "all singers mixed".
- `multi-singer` — adapter exists but reports UNAVAILABLE until a properly
  licensed checkpoint is provisioned. No fake tracks are ever emitted.

## 5. Licensing summary

- ✅ Commercial-safe picks: SepFormer-Libri2Mix (Apache-2.0), MossFormer2
  (Apache-2.0, alternate), Demucs (MIT), pyannote code (MIT; weights gated but
  MIT-licensed per author).
- ⚠️ Verify before commercial use: VoxCeleb-trained embeddings, anything
  trained on private data (MossFormer2 partly), MVSep-hosted checkpoints.
- ❌ Avoid: WSJ0-trained checkpoints for commercial product; unlicensed
  MVSep model mirrors.

## 6. Hardware reality (8 GB RAM, CPU-only)

| Adapter | Est. RAM | Feasible? |
|---|---|---|
| sepformer-libri2mix | ~0.5–1.5 GB (chunked) | Yes for ≤10 min clips |
| ecapa-voxceleb | ~0.3 GB | Yes |
| pyannote diarization | ~1–2 GB | Yes, slow |
| demucs-stems | ~2–6 GB | Marginal — chunked/short clips only; warnings emitted |
| multi-singer | n/a | unavailable |

One model loaded at a time; `unload_model()` + `gc` after each job.
