# Inference worker image — runs the same worker protocol as local-worker,
# deployed server-side. Build context MUST be the repo root:
#   docker build -f local-worker/Dockerfile -t voicesplit-worker .
FROM python:3.12-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY ai-engine ./ai-engine
COPY local-worker ./local-worker
RUN pip install --no-cache-dir ./ai-engine "./local-worker[inference]"

# Model weights persist across container restarts via volumes.
# Provision once after first deploy:
#   docker exec <worker> python -m ai_engine.cli download sepformer-libri2mix
ENV WORKSPACE_DIR=/tmp/vs-workspace \
    HF_HOME=/models/hf \
    LOG_LEVEL=INFO

VOLUME ["/app/ai-engine/models", "/models"]

CMD ["python", "-m", "worker.main"]
