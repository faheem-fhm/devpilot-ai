# Hardened non-root Dockerfile for DevPilot AI Agent Worker
FROM python:3.12-slim

RUN groupadd -r devpilot && useradd -r -g devpilot -m devpilot \
    && apt-get update && apt-get install -y --no-install-recommends git \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY agent-engine/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY agent-engine/ ./
RUN mkdir -p /app/workspaces && chown -R devpilot:devpilot /app

USER devpilot
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health')" || exit 1

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
