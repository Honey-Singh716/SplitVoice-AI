# VoiceSplit AI — Architecture

VoiceSplit AI separates overlapping human voices (speech or singing) into
individual, synchronized audio tracks. This document records every important
architectural decision (ADRs) for the project.

## 1. System overview

```
┌─────────────┐   HTTPS    ┌──────────────┐   WS/HTTP   ┌─────────────────┐
│  Frontend   │ ────────▶ │   Backend    │ ──────────▶ │  Local Worker   │
│ (Cloudflare │           │  (FastAPI,   │   job      │ (Windows, CPU,  │
│   Pages)    │ ◀──────── │   optional)  │   protocol │  PyTorch)       │
└──────┬──────┘           └──────┬───────┘             └────────┬────────┘
       │                         │                              │
       │                         ▼                              ▼
       │                  ┌──────────────┐              ┌──────────────┐
       └─────────────────▶│  Supabase    │              │  ai-engine   │
                          │  (Postgres,  │              │  (adapters)  │
                          │  Auth,       │              └──────────────┘
                          │  Storage)    │
                          └──────────────┘
```

- **Frontend**: React + TypeScript + Vite + Tailwind, hosted on Cloudflare Pages.
- **Backend**: FastAPI control plane. Owns jobs, auth verification, DB access,
  and dispatches AI jobs to a worker.
- **Local Worker**: Runs on the developer's/user's Windows machine. Pulls or
  receives jobs, runs the AI engine (PyTorch, CPU-only), uploads results.
- **ai-engine**: Model-agnostic separation engine behind adapter interfaces.
  No fake implementations — every adapter either wraps a real model or raises
  `ModelNotAvailableError`.
- **Supabase**: Postgres (via SQLAlchemy/Alembic), Auth (JWT), Storage
  (bucket for uploads and separated tracks, free tier).

## ADR-001: CPU-only inference on a local worker

**Context**: 8 GB RAM, no GPU, ₹0 budget. Server-side GPU inference is not
possible at zero cost.
**Decision**: The backend never runs AI models. It is a control plane that
queues jobs. A local worker (same repo, `local-worker/`) performs inference on
CPU using small/medium separation models (e.g., lightweight Conv-TasNet-style
or Demucs-derived speech adapters). Heavy model weights are downloaded
on-demand by the worker into `ai-engine/models/` — never committed, never
auto-downloaded at install time.
**Consequences**: Long-running jobs; requires a WebSocket or polling channel;
worker availability is user-dependent. This is acceptable for a local-first
product and keeps cloud costs at zero.

## ADR-002: Separation ≠ diarization

**Context**: Speaker diarization only answers "who spoke when"; it produces no
audio. The product requires actual separated waveforms.
**Decision**: Two orthogonal adapter families:
- `SeparationAdapter` — produces N isolated audio tracks from a mixture.
- `SpeakerAdapter` — optional post/pre-processing: diarization, speaker
  embeddings, target-speaker extraction. Diarization output is used to label,
  order, or select tracks; it never substitutes for separation.
**Consequences**: A model that only diarizes cannot power the core feature.

## ADR-003: Job-oriented async pipeline

**Decision**: All processing is a `Job` with stages
(`uploaded → queued → separating → uploading → completed/failed`). The backend
persists job state in Postgres; the worker reports progress over the worker
protocol. Frontend polls/streams job status via TanStack Query.

## ADR-004: Supabase for auth + storage + DB

**Decision**: Supabase free tier for Postgres, Auth (email + OAuth), and
Storage buckets (`uploads`, `results`). Backend verifies Supabase JWTs.
Alembic manages schema migrations against Supabase Postgres.

## ADR-005: Storage layout

```
uploads/{user_id}/{job_id}/source.{ext}
results/{user_id}/{job_id}/track_{index}.{ext}
results/{user_id}/{job_id}/mixdown.{ext}   # optional reconstruction
```

Objects are private; access via short-lived signed URLs minted by the backend
after ownership checks.

## ADR-006: Model adapter registry

**Decision**: `ai-engine` exposes a registry:

```python
class SeparationAdapter(Protocol):
    name: str
    supported_modes: set[SeparationMode]  # SPEECH | SINGING
    max_speakers: int
    def is_available(self) -> bool: ...      # weights present? deps ok?
    def separate(self, audio: AudioInput, config: SeparationConfig) -> list[AudioTrack]: ...
```

Adapters: `demucs_adapter` (music/singing separation),
`speech_separator_adapter` (speech), with stubs that report unavailability
until weights are provisioned. Singer separation is strictly opt-in per model
capability — no overpromising.

## ADR-007: Worker protocol is transport-agnostic

The worker↔backend contract is defined in `shared/worker-protocol.md` and
implemented as JSON messages. Phase 1 uses HTTP polling + signed-URL uploads;
WebSocket push can be added later without changing the message schema.

## ADR-008: Frontend architecture

Zustand for local UI/session state; TanStack Query for all server state;
React Router for routes; WaveSurfer.js + Web Audio API for waveform preview,
mute/solo, and mix reconstruction (client-side sum before export).

## ADR-009: Secrets & safety

- `.env.example` files contain placeholders only; `.env*` is gitignored.
- Supabase service-role key lives only in backend env, never in frontend.
- No model weights or credentials in git.
- Upload validation: extension allowlist, size cap, ffprobe sniffing.

## ADR-010: Optional Docker

Docker/compose exists only as a deployment convenience. Normal development is
plain PowerShell + venv + npm — no Docker required.

## ADR-011: Hosted inference workers for the SaaS product

**Context**: The product is a hosted SaaS — customers must never install
Python, FFmpeg, models, or run commands. ADR-001's local-worker model remains
valid for development and self-hosting, but production inference must run on
server infrastructure.

**Decision**: The same `local-worker` codebase is deployed as a containerized
inference service (`local-worker/Dockerfile`, build context = repo root). It
uses the identical HTTP polling protocol (`shared/worker-protocol.md`) against
the production API — no protocol changes required. Deployment topology:

- API: lightweight FastAPI container (any host).
- Workers: N CPU replicas, one job at a time each (memory-bound); DB leases
  handle claiming, expiry handles crash recovery, `attempts`/`max_attempts`
  bound retries.
- Free serverless tiers are unsuitable for inference (~2 GB RAM, minutes of
  compute per job) — documented in `infrastructure/deploy.md`.

**Consequences**: Customer UX is browser-only. Worker capacity becomes an ops
concern (queue depth, replica count) rather than a user concern. Local-worker
mode remains supported for development and privacy-focused self-hosters.
