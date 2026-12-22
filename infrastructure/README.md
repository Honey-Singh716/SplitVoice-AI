# Infrastructure notes

- **Frontend**: static build (`frontend/dist`) → Cloudflare Pages. SPA
  fallback is automatic on Pages. Set `VITE_*` env vars as Pages build env.
- **Backend**: runs anywhere Python 3.11+ runs; a Dockerfile is provided for
  convenience but is not required. Free options: Railway/Render free tiers,
  or keep it local during development.
- **Database/Auth/Storage**: Supabase free tier. Create buckets `uploads` and
  `results` (private) in the dashboard; run Alembic migrations for the `jobs`
  and `tracks` tables.
- **Worker**: runs on the end user's Windows machine; no hosting needed.
