# Local worker protocol

Transport-agnostic JSON message schema between backend and local worker.
Phase 1 uses HTTP polling + signed-URL upload; the schema is stable so a
WebSocket transport can be added later.

## Lifecycle

```
worker ──HELLO──▶ backend          (worker announces capabilities)
backend ──JOB_OFFER──▶ worker      (or worker polls GET /worker/jobs/next)
worker ──JOB_ACCEPT / JOB_DECLINE▶ backend
worker ──JOB_PROGRESS──▶ backend   (stage + percent, repeated)
worker ──JOB_RESULT──▶ backend     (track metadata + storage paths)
   or worker ──JOB_ERROR──▶ backend
backend ──JOB_CANCEL──▶ worker     (optional, cooperative)
```

## Messages

### HELLO (worker → backend)
```json
{
  "type": "HELLO",
  "worker_id": "uuid",
  "version": "0.1.0",
  "platform": "windows",
  "capabilities": {
    "ram_mb": 8192,
    "cpu_cores": 8,
    "has_ffmpeg": true,
    "has_cuda": false,
    "adapters": [
      { "name": "speech-separator-tasnet", "modes": ["speech"],
        "max_speakers": 4, "available": true }
    ]
  }
}
```

### JOB_OFFER / poll response (backend → worker)
```json
{
  "job_id": "uuid",
  "mode": "speech",
  "config": { "max_speakers": 2, "model": "auto" },
  "source": {
    "download_url": "https://...signed GET...",
    "filename": "mix.wav",
    "size_bytes": 12345678,
    "duration_ms": 60000
  },
  "result_uploads": [
    { "track_index": 0, "upload_url": "https://...signed PUT..." },
    { "track_index": 1, "upload_url": "https://...signed PUT..." }
  ]
}
```

### JOB_PROGRESS (worker → backend)
```json
{ "type": "JOB_PROGRESS", "job_id": "uuid", "stage": "separating",
  "percent": 42, "message": "chunk 120/300" }
```
Stages: `downloading → probing → separating → encoding → uploading → done`

### JOB_RESULT (worker → backend)
```json
{
  "type": "JOB_RESULT",
  "job_id": "uuid",
  "tracks": [
    { "index": 0, "label": "Speaker 1", "duration_ms": 60000,
      "sample_rate": 44100, "storage_path": "results/.../track_0.wav" }
  ],
  "warnings": []
}
```

### JOB_ERROR (worker → backend)
```json
{ "type": "JOB_ERROR", "job_id": "uuid", "code": "OOM",
  "message": "...", "retryable": true }
```

### HEARTBEAT (worker → backend)
`{ "type": "HEARTBEAT", "worker_id": "uuid", "active_jobs": 1 }`

## Rules

- All IDs are UUIDs. All timestamps ISO-8601 UTC.
- Worker must be idempotent: a retried `JOB_RESULT` for a completed job is
  acknowledged, not duplicated.
- Worker never receives Supabase credentials — only short-lived signed URLs.
- Worker reports `available: false` for adapters whose weights are not
  provisioned; backend must not dispatch jobs to unavailable adapters.
- Cancellation is cooperative: worker checks a cancel flag between chunks.
