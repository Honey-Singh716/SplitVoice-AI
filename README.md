# VoiceSplit AI

Separates overlapping human voices — speech **and** singing — into individual,
synchronized audio tracks. Customers use it entirely in the browser; the
hosted backend queues jobs and dedicated inference workers do the AI
processing server-side. Zero-budget-friendly stack: React frontend on
Cloudflare Pages, FastAPI backend, Supabase (Postgres/Auth/Storage), and
CPU inference workers.

> **Note:** `local-worker/` is the inference worker codebase — the same code
> runs locally for development and as a containerized service in production.
> See [infrastructure/deploy.md](infrastructure/deploy.md) for hosted setup.

> **Foundation stage.** The architecture, API contract, and scaffolding are in
> place. AI inference is wired through real adapter interfaces but model
> weights are not bundled and inference paths land in Phase 1 — nothing fake
> is generated anywhere.

## Layout

```
frontend/        React + TS + Vite + Tailwind app (Cloudflare Pages)
backend/         FastAPI control plane: auth, jobs, uploads, worker API
ai-engine/       PyTorch separation adapters (speech, singing, diarization)
local-worker/    Windows CPU worker that polls the backend and runs ai-engine
shared/          Cross-component contracts (worker protocol)
docs/            architecture.md · api-contract.md · roadmap.md
infrastructure/  Docker/compose + Cloudflare config (optional)
```

## Docs

- [docs/architecture.md](docs/architecture.md) — system design + ADRs
- [docs/api-contract.md](docs/api-contract.md) — REST + worker protocol
- [docs/roadmap.md](docs/roadmap.md) — phased plan
- [shared/worker-protocol.md](shared/worker-protocol.md) — worker message schema
- [infrastructure/deploy.md](infrastructure/deploy.md) — production deployment (API + workers + Supabase + Pages)

## Prerequisites (Windows 11)

- Python 3.11+
- Node.js 20+
- FFmpeg on PATH (`winget install ffmpeg` or choco)
- A free Supabase project (for auth/db/storage)

## Quick start (PowerShell)

```powershell
# 1. Backend
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e ".[dev]"
copy .env.example .env      # fill in Supabase + DATABASE_URL
alembic upgrade head        # after first migration exists (Phase 1)
uvicorn app.main:app --reload --port 8000

# 2. Frontend (new terminal)
cd frontend
npm install
copy .env.example .env.local   # fill in VITE_SUPABASE_* and VITE_API_BASE_URL
npm run dev                    # http://localhost:5173

# 3. Local worker (new terminal, optional until Phase 1)
cd local-worker
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e ../ai-engine
pip install -e .
copy .env.example .env         # set BACKEND_URL=http://127.0.0.1:8000
python -m worker.main
```

## Checks

```powershell
cd backend;      .\.venv\Scripts\python -m pytest; .\.venv\Scripts\ruff check app
cd ai-engine;    python -m pytest tests
cd frontend;     npm run build
```

## Hard rules

- No fake AI output — adapters raise `ModelNotAvailableError` until real
  weights are provisioned.
- No credentials in git — only `.env.example` files.
- No automatic model downloads — weights are provisioned explicitly.
