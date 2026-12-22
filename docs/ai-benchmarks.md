# AI Benchmarks — VoiceSplit AI

No accuracy numbers are invented. Metrics below are computed by
`ai_engine.metrics` / `ai_engine.cli benchmark` from REAL signals only.

## Methodology

1. Obtain legally usable recordings (see §Datasets).
2. Build mixtures: `python scripts/make_mixture.py -o mix.wav src1.wav src2.wav`
3. Run separation: `python -m ai_engine.cli separate mix.wav -o out/ --mode speech`
4. Score vs references: `python -m ai_engine.cli benchmark mix.wav ref1.wav ref2.wav --estimates out/track_00*.wav out/track_01*.wav`

Metrics: SI-SDR (scale-invariant), SI-SIR (interference rejection), SI-SAR
(artifacts), SDR, leakage ratio. SI-SDRi = SI-SDR(est) − SI-SDR(mix).

## Datasets (license-checked)

| Dataset | Content | License | Use |
|---|---|---|---|
| Libri2Mix / LibriSpeech | read speech, 2-speaker mixes | CC BY 4.0 | Primary speech benchmark — matches SepFormer training domain (optimistic bound) |
| WSJ0-2mix | read speech mixes | **non-commercial** | Research eval only — do NOT use for commercial claims |
| WHAM!/WHAMR! | noisy/reverberant speech | varies (check) | Robustness eval |
| MedleyVox | multi-singer eval set | research | Singing eval — no official separation weights |
| MUSDB18-HQ | music stems | MIT (dataset terms apply) | Stem-separation sanity checks |
| Self-recorded | your own voice + consent | yours | Most honest real-world test |

## Test matrix (planned)

| Case | Expected | Status |
|---|---|---|
| 2 speakers, clean read speech | high SI-SDRi (~15-20 dB on Libri2Mix-domain) | pending weights |
| 3 speakers | model clamps to 2 → warning emitted | pending |
| Background noise | degraded SI-SDRi; report honestly | pending |
| Unequal levels | check quieter-speaker track SI-SDR | pending |
| Music under speech | expect leakage; document | pending |
| Singing (duet) | stems only; vocals = both singers — labeled | pending |

## Listening checklist (human eval)

For each output track verify:
- [ ] synchronized with source (no drift)
- [ ] correct duration (±2%)
- [ ] no clipping (peak < 0 dBFS)
- [ ] target voice dominant, other voice leakage acceptable
- [ ] no musical noise / warbling artifacts
- [ ] speech remains intelligible

## Known metric caveats

- SI-SDR assumes aligned, same-length signals — resample mismatches distort it.
- Permutation: track order is arbitrary; score best-permutation or label first.
- Reference-based metrics need ground truth — synthetic mixtures only.
