# VoiceSplit AI — Roadmap

## Phase 0 — Foundation (this stage)
- [x] Repo structure, docs, API contract, DB schema design
- [x] Backend skeleton (FastAPI, config, DB models, health endpoint)
- [x] Frontend skeleton (Vite + React + TS + Tailwind + routing + state)
- [x] ai-engine adapter interfaces (no model downloads)
- [x] local-worker protocol + skeleton
- [x] `.env.example` files, PowerShell dev instructions

## Phase 1 — End-to-end speech separation (local)
- [ ] Alembic initial migration against Supabase Postgres
- [ ] Supabase Auth wiring (frontend login, JWT verify on backend)
- [ ] Upload flow → Supabase Storage signed URLs
- [ ] Worker polling loop + job claim/complete endpoints
- [ ] First real adapter: speech separation model (CPU-feasible, e.g.
      lightweight SepFormer/Conv-TasNet variant) with on-demand weight download
- [ ] Track preview UI (WaveSurfer), mute/solo, client-side mixdown
- [ ] Track export (WAV/MP3) download

## Phase 2 — Product polish
- [ ] Job progress streaming (SSE or WS)
- [ ] Speaker labeling via diarization adapter (post-separation labeling only)
- [ ] Target-speaker isolation / voice removal (keep/remove selection)
- [ ] Queue management, job history, retries
- [ ] Rate limiting, upload quotas, abuse controls

## Phase 3 — Singing separation
- [ ] Singing separation adapter (e.g., Demucs-based) — opt-in, documented
      hardware requirements; clearly labeled "experimental"

## Phase 4 — Remote worker (optional, still low-cost)
- [ ] Worker protocol over WebSocket
- [ ] Optional remote GPU worker registration (bring-your-own hardware)
- [ ] Cloudflare Pages production deploy + custom domain

## Explicit non-goals (for now)
- Real-time/live separation
- Video processing beyond audio extraction
- Speaker verification against enrolled identities
- Any paid API dependency
