# VoiceSplit AI — API Contract (v1 draft)

Base URL: `/api/v1`. Auth: `Authorization: Bearer <supabase_jwt>`.
All request/response bodies are JSON unless noted. Errors follow:

```json
{ "error": { "code": "JOB_NOT_FOUND", "message": "...", "details": {} } }
```

## Auth

Supabase Auth is the identity provider. The frontend obtains a JWT via
supabase-js; the backend only verifies it (JWKS/`supabase` verifier).

## Endpoints

### `GET /health`
→ `{ "status": "ok", "version": "0.1.0" }` (unauthenticated)

### `GET /me`
→ `{ "id": "uuid", "email": "...", "created_at": "..." }`

### `POST /uploads`
`multipart/form-data`: `file` (audio), `mode` (`speech|singing`),
`max_speakers` (int, 2–8, default 2).
→ `201 { "job_id": "uuid", "upload": { "path": "...", "size_bytes": n } }`
Server stores file in Supabase Storage `uploads/` and creates a `Job`.

### `GET /jobs`
Query: `status?`, `limit`, `cursor`. → paginated list of jobs.

### `GET /jobs/{job_id}`
→ `{ "id", "status", "mode", "progress": {"stage": "...", "percent": 0-100},
     "tracks": [TrackSummary...], "error": null|{code,message}, "created_at" }`

### `POST /jobs/{job_id}/cancel`
→ `{ "status": "cancelling" }` (cooperative cancel at next stage boundary)

### `GET /jobs/{job_id}/tracks`
→ list of separated tracks:
```json
{ "tracks": [ { "id", "index", "label": "Speaker 1"|"Singer 1",
    "duration_ms": 0, "sample_rate": 44100,
    "playback_url": "https://...signed...", "download_url": "https://...signed..." } ] }
```

### `POST /jobs/{job_id}/mixdown`
Body: `{ "include": [track_id...], "gain_db": { "track_id": 0.0 } }`
→ `{ "mixdown_url": "https://...signed..." }`
(Optionally rendered server-side; client-side Web Audio mix is the default.)

### `DELETE /jobs/{job_id}`
→ `204`. Deletes job, storage objects, cascades tracks.

## Worker protocol (backend ↔ local worker)

Defined in `shared/worker-protocol.md`. Summary:

- `HELLO` / `CAPABILITIES` — worker registers models, RAM, ffmpeg presence.
- `JOB_OFFER` — backend offers `{job_id, source_url(signed), mode, config}`.
- `JOB_ACCEPT` / `JOB_DECLINE`
- `JOB_PROGRESS {job_id, stage, percent}`
- `JOB_RESULT {job_id, tracks: [{index, storage_path, ...}]}`
- `JOB_ERROR {job_id, code, message}`
- `HEARTBEAT`

Phase 1 transport: worker polls `GET /worker/jobs/next` and uploads results
to signed URLs (`PUT`), then calls `POST /worker/jobs/{id}/complete`.
WebSocket upgrade is a later optimization; the message schema is unchanged.

## Status codes

`400` validation · `401` unauthenticated · `403` forbidden · `404` not found ·
`409` job state conflict · `413` file too large · `422`unprocessable ·
`429` rate limited · `500` internal.
