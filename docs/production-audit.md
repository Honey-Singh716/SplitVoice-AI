# VoiceSplit AI — Production Audit (Prompt 7)

Date: 2025-12-23 · Auditor: Devin · Scope: full repository

## Verdict

**NOT production-ready.** Core security architecture is sound and verified by
tests, but real AI inference has never run end-to-end (model weights
undownloadable from this machine) and several audit areas could not be
exercised. Treat as a working development/staging build.

## 1. Security audit

### Verified controls (code + tests)

| Area | Status | Evidence |
|---|---|---|
| Authentication | OK | Supabase JWT verified server-side; `/auth/me` live-tested against real project |
| JWT validation | OK | Bearer token required on all user endpoints; invalid/missing → 401 |
| User data isolation | OK | 32 backend tests cover cross-user project/asset/job/track denial (IDOR checks) |
| Authorization | OK | Every resource query scoped by `user_id`; ownership enforced in services |
| Upload validation | OK | Extension + MIME + size (500 MB) + server-side ffprobe metadata check |
| Storage permissions | OK | Private buckets; browser access only via 1-hour signed URLs (`storage.py:72-88`) |
| Download authorization | OK | Track downloads require ownership; signed URL minted per request |
| Path traversal | OK | `safe_filename()` sanitizes; object paths are `user_id/asset_id/name` UUIDs |
| SQL injection | OK | SQLAlchemy ORM throughout; no raw string interpolation found |
| Secrets | OK | `.env` files gitignored (`git check-ignore` verified); no keys in tracked files |
| CORS | OK | Explicit origin list from `CORS_ORIGINS`, not wildcard |
| Rate limiting | OK | `app/core/rate_limit.py` on auth/upload/job endpoints |
| Worker auth | OK | `X-Worker-Token` vs `WORKER_TOKEN`; warns loudly if unset |
| Idempotency | OK | `Idempotency-Key` header + DB unique constraint; frontend sends stable UUIDs |
| File deletion | OK | Cascading delete of assets/jobs/tracks + storage objects |

### Issues found & fixed this audit

- **DATABASE_URL credential encoding** — password contained `@`, breaking
  psycopg DSN parsing → fixed by URL-encoding (user then simplified the
  password; connectivity re-verified `select 1`).
- **Missing frontend idempotency** — job creation could duplicate on retry →
  fixed in `42b71e2` (stable UUID per submission).
- **No GET retry / no error boundary** — fixed in `42b71e2`.

### Unresolved / unverifiable

- **Supabase RLS policies** — buckets are private and all access goes through
  the backend's service role, so RLS is defense-in-depth only. Policies were
  NOT audited in the Supabase dashboard (no access). Recommend enabling RLS
  on `uploads`/`results` buckets as a second layer.
- **Dependency vulnerabilities** — `npm audit` / `pip-audit` not run to
  completion in this session; should be run in CI.
- **SSRF** — no outbound fetch of user-supplied URLs exists in the codebase
  (storage SDK only), so SSRF surface is minimal; not dynamically tested.
- **Resource exhaustion** — upload size/duration caps exist; concurrent-job
  cap (`max_active_jobs=3`) exists; memory limits on inference NOT load-tested.

## 2. Performance audit

Not load-tested (no production-like traffic). Known characteristics:

- API: FastAPI sync endpoints on threadpool; SQLite→Postgres now live.
- Uploads: direct-to-Supabase signed PUT (bypasses API — good for large files).
- Audio decode/probe: server-side ffprobe on temp files.
- AI inference: SepFormer ~2 GB RAM CPU-bound; Demucs ~6 GB opt-in. On the
  dev laptop (8 GB, no GPU) only small jobs are feasible; production needs
  dedicated workers (see `infrastructure/deploy.md`).
- Frontend: wavesurfer lazy-chunked; landing canvases pause off-screen and
  respect reduced-motion.

**No invented numbers** — real measurements require a deployed worker.

## 3. Audio quality audit

**Cannot be performed.** No model weights exist on this machine
(huggingface.co unreachable) and no worker has executed a real job. The
sample-studio demo uses prepared/synthesized audio and is labeled as such.
Timing alignment, leakage, clipping, and export validity of REAL separation
output remain unverified.

## 4. Test results

| Suite | Result |
|---|---|
| Backend pytest | **32/32 passed** (auth, isolation, uploads, jobs, limits, storage, worker, migrations) |
| ai-engine pytest | 19/19 passed (earlier session) |
| Frontend `tsc -b` + `vite build` | clean |
| Frontend unit/e2e tests | none exist — gap |
| Live E2E (register→upload→job→tracks) | blocked: needs running worker + model weights |

## 5. Deployment readiness

- Backend: runs against real Supabase Postgres (verified).
- Missing for production: deployed inference worker(s), model weights,
  HTTPS domain, RLS audit, dependency scan in CI, load test, real-audio QA.

## Recommended next actions

1. Deploy one CPU worker (`local-worker/Dockerfile`) with `WORKER_TOKEN` set.
2. Download model weights inside the worker (`ai_engine.cli download …`).
3. Run one real job end-to-end and perform the audio-quality checklist.
4. Enable Supabase RLS on storage buckets; run `npm audit` + `pip-audit`.
5. Add frontend tests (Vitest) for auth flow and workspace controls.
