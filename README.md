# DevPilot AI — Autonomous Coding Agent & Real-Time IDE

DevPilot AI is an end-to-end AI software-development agent that turns natural-language requests into structured plans, requests human approval for consequential actions, edits workspace files with inspectable Monaco diffs, runs code inside an isolated execution sandbox, and repairs errors within bounded retries.

## Architecture

- **Frontend (`frontend/`)**: Next.js (App Router, TypeScript, Tailwind CSS) with Monaco Editor (`Editor` + `DiffEditor`), real-time SSE streaming, and Deep Ocean & Cyan WCAG AA dark mode design system (`IBM Plex Sans` + `JetBrains Mono`).
- **API Gateway (`frontend/app/api/*`)**: Validates inputs with Zod, enforces rate limits, and communicates with the FastAPI worker using server-side `AGENT_WORKER_SECRET`.
- **Agent Engine (`agent-engine/`)**: Python FastAPI orchestrator (`Planner → Approval Gate → Coder → Sandbox → Debugger → Summary & Git Checkpoint`), Ollama & Cloud model router, path-traversal-proof filesystem tools, and allowlisted sandbox executor.
- **Database (`database/schema.sql`)**: Supabase PostgreSQL schema with Row Level Security (RLS) across all 8 tables.
- **Container (`docker/Dockerfile`)**: Non-root `devpilot` user, healthcheck, and isolated sandbox support.

## Quick Start (Local)

1. **Copy environment config**:
   ```bash
   cp .env.example .env
   ```
2. **Start the FastAPI Agent Engine**:
   ```bash
   cd agent-engine
   pip install -r requirements.txt
   uvicorn main:app --host 127.0.0.1 --port 8000 --reload
   ```
3. **Start the Next.js Frontend**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
4. Open `http://localhost:3000` in your browser.
