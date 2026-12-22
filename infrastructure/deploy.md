# Production deployment — hosted VoiceSplit AI

Customers never install anything. This doc is for whoever operates the
deployment (developer/infra responsibility).

## Components

| Component | Image / host | Role |
|---|---|---|
| Frontend | Cloudflare Pages (static `frontend/dist`) | Marketing + app UI |
| API | `backend/Dockerfile` → any container host | Auth, jobs, storage signing, exports |
| Inference worker | `local-worker/Dockerfile` → CPU VM/container | Claims jobs, runs separation, uploads tracks |
| Database + Auth + Storage | Supabase (free tier OK to start) | Postgres, JWT auth, private buckets |

The worker uses the exact same HTTP polling protocol as local development —
it is the same codebase, just deployed. See `shared/worker-protocol.md`.

## Why not serverless for inference

SepFormer CPU inference needs ~2 GB RAM and real compute minutes per minute
of audio. Free serverless tiers (typical 512 MB–1 GB, seconds-long exec
limits) cannot run it. Use a small always-on VM or container service
(e.g. a €4–8/mo VPS, Railway/Render paid tier, or Fly.io machine) sized
for the model you serve. The API itself is lightweight and can stay on
free tiers.

## Environment variables

### API (`backend/.env`)

```
DATABASE_URL=postgresql+psycopg://...        # Supabase pooler URL
SUPABASE_URL=https://<project>.supabase.co
SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...                # server-only, never expose
SUPABASE_JWT_SECRET=...
STORAGE_BUCKET_UPLOADS=uploads
STORAGE_BUCKET_RESULTS=results
WORKER_TOKEN=<long random string>            # shared with worker(s)
CORS_ORIGINS=https://voicesplit.ai,https://www.voicesplit.ai
```

Create the two **private** buckets in Supabase Storage: `uploads`, `results`.

### Worker (`local-worker` env)

```
BACKEND_URL=https://api.voicesplit.ai        # no trailing slash
WORKER_TOKEN=<same long random string>
WORKER_ID=worker-prod-1                      # unique per worker instance
POLL_INTERVAL_SECONDS=5
WORKSPACE_DIR=/tmp/vs-workspace
LOG_LEVEL=INFO
```

### Frontend (`frontend/.env.production` → build args)

```
VITE_API_BASE_URL=https://api.voicesplit.ai/api/v1
VITE_SUPABASE_URL=https://<project>.supabase.co
VITE_SUPABASE_ANON_KEY=...
```

## Deploy steps

1. **Supabase**: create project → Auth (email/password) → create private
   buckets `uploads` + `results` → run migrations:
   `cd backend && alembic upgrade head` (with `DATABASE_URL` set).
2. **API**: build `backend/Dockerfile`, deploy to container host, set env.
   Verify `GET /api/v1/health` and `/api/v1/config`.
3. **Worker**: build `local-worker/Dockerfile` (context = repo root),
   deploy ≥1 instance, set env. First run provisions nothing — download
   weights once:
   `docker exec <worker> python -m ai_engine.cli download sepformer-libri2mix`
   Models land in the `/app/ai-engine/models` volume (~350 MB).
4. **Frontend**: `npm run build` in `frontend/`, deploy `dist/` to
   Cloudflare Pages with the env vars above.

## Capacity & concurrency

- One CPU worker comfortably handles **one job at a time** (SepFormer is
  memory-hungry). Run N worker replicas for N concurrent jobs — each polls
  independently and claims distinct jobs via DB leases.
- Worker failure recovery is built in: leases expire, jobs return to
  `pending`, and `attempts`/`max_attempts` bound retries.
- Rate limits (`RATE_LIMIT_*` env) protect the API; upload size/duration
  limits are enforced server-side before queueing.
- Monitor worker RAM — if inference OOMs, the job fails with a retryable
  error and the UI shows a friendly message.

## Local development (developers only)

Customer-facing flows never require this. For development:

```powershell
# backend (SQLite fallback works without Supabase)
cd backend; python -m venv .venv; .\.venv\Scripts\Activate.ps1
pip install -e ".[dev]"; uvicorn app.main:app --reload --port 8000

# worker against local API
cd local-worker; pip install -e ..\ai-engine -e .
python -m worker.main   # WORKER_TOKEN unset = dev open mode

# frontend
cd frontend; npm install; npm run dev
```
