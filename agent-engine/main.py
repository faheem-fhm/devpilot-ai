"""
DevPilot AI Agent Engine (FastAPI Worker).
Handles authenticated orchestration, SSE streaming, path-validated file ops,
sandboxed command execution, Git checkpoints, and ZIP project export.
"""
from __future__ import annotations

import asyncio
import hmac
import io
import json
import os
import re
import zipfile
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from core.orchestrator import execute_agent_loop
from core.state import REGISTRY
from sandbox.executor import run_in_sandbox
from tools.filesystem import PathSecurityError, WorkspaceFS
from tools.git_tools import create_checkpoint, git_status_and_diff, restore_checkpoint
from tools.terminal import CommandSecurityError

load_dotenv()

WORKSPACES_ROOT = Path(os.getenv("WORKSPACES_ROOT", Path(__file__).parent / "workspaces")).resolve()
WORKSPACES_ROOT.mkdir(parents=True, exist_ok=True)
PROJECT_ID_RE = re.compile(r"^[a-zA-Z0-9_-]{3,64}$")

app = FastAPI(title="DevPilot AI Agent Engine", version="1.0.0")

allowed_origins = [
    o.strip()
    for o in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(",")
    if o.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


def verify_worker_secret(authorization: str | None = Header(default=None)) -> None:
    expected = os.getenv("AGENT_WORKER_SECRET", "").strip()
    if not expected:
        # Local dev fallback when AGENT_WORKER_SECRET is not set
        return
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing worker authorization header.")
    token = authorization.removeprefix("Bearer ").strip()
    if not hmac.compare_digest(token, expected):
        raise HTTPException(status_code=403, detail="Invalid worker secret.")


def get_workspace(project_id: str) -> Path:
    if not PROJECT_ID_RE.match(project_id):
        raise HTTPException(status_code=400, detail="Invalid project_id format.")
    ws = (WORKSPACES_ROOT / project_id).resolve()
    if not ws.is_relative_to(WORKSPACES_ROOT):
        raise HTTPException(status_code=400, detail="Invalid workspace path.")
    ws.mkdir(parents=True, exist_ok=True)
    return ws


class RunTaskRequest(BaseModel):
    project_id: str = Field(..., min_length=3, max_length=64)
    prompt: str = Field(..., min_length=1, max_length=4000)
    provider: str | None = None
    model: str | None = None
    auto_approve: bool = False


class ApprovalRequest(BaseModel):
    approved: bool


class FileWriteRequest(BaseModel):
    project_id: str
    path: str
    content: str


class SandboxExecRequest(BaseModel):
    project_id: str
    command: str
    timeout_seconds: int = 30
    stdin_data: str | None = Field(default=None, max_length=16000)


class CheckpointRequest(BaseModel):
    project_id: str
    message: str = "Manual checkpoint"


class RestoreRequest(BaseModel):
    project_id: str
    commit_hash: str


@app.get("/health")
async def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "service": "devpilot-agent-engine",
        "provider": os.getenv("AI_PROVIDER", "ollama"),
        "sandbox_mode": os.getenv("SANDBOX_MODE", "local"),
    }


@app.post("/tasks/run", dependencies=[Depends(verify_worker_secret)])
async def start_task(req: RunTaskRequest) -> dict[str, Any]:
    ws = get_workspace(req.project_id)
    max_steps = int(os.getenv("MAX_AGENT_STEPS", "12"))
    task = REGISTRY.create(req.project_id, req.prompt, max_steps=max_steps)
    asyncio.create_task(execute_agent_loop(task, ws, req.provider, req.model, req.auto_approve))
    return {"task_id": task.task_id, "status": task.status}


@app.get("/tasks/{task_id}/stream", dependencies=[Depends(verify_worker_secret)])
async def stream_task(task_id: str):
    task = REGISTRY.get(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")

    queue: asyncio.Queue[dict[str, Any] | None] = asyncio.Queue()
    for ev in task.events:
        queue.put_nowait(ev)
    if task.status in {"completed", "rejected", "failed"}:
        queue.put_nowait(None)
    else:
        task.subscribers.append(queue)

    async def event_gen():
        try:
            while True:
                item = await queue.get()
                if item is None:
                    yield "event: done\ndata: {}\n\n"
                    break
                yield f"data: {json.dumps(item)}\n\n"
        finally:
            if queue in task.subscribers:
                task.subscribers.remove(queue)

    return StreamingResponse(event_gen(), media_type="text/event-stream")


@app.post("/tasks/{task_id}/approve", dependencies=[Depends(verify_worker_secret)])
async def approve_task(task_id: str, req: ApprovalRequest) -> dict[str, Any]:
    task = REGISTRY.get(task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found.")
    task.approved = req.approved
    task.approval_event.set()
    return {"task_id": task_id, "approved": req.approved}


@app.get("/files/tree", dependencies=[Depends(verify_worker_secret)])
async def list_workspace_files(project_id: str = Query(...)) -> dict[str, Any]:
    ws = get_workspace(project_id)
    fs = WorkspaceFS(ws)
    return {"project_id": project_id, "files": fs.list_files()}


@app.get("/files/read", dependencies=[Depends(verify_worker_secret)])
async def read_workspace_file(project_id: str = Query(...), path: str = Query(...)) -> dict[str, Any]:
    ws = get_workspace(project_id)
    fs = WorkspaceFS(ws)
    try:
        content = fs.read_file(path)
        return {"path": path, "content": content}
    except PathSecurityError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.put("/files/write", dependencies=[Depends(verify_worker_secret)])
async def write_workspace_file(req: FileWriteRequest) -> dict[str, Any]:
    ws = get_workspace(req.project_id)
    fs = WorkspaceFS(ws)
    try:
        return fs.create_file(req.path, req.content)
    except PathSecurityError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/sandbox/exec", dependencies=[Depends(verify_worker_secret)])
async def exec_sandbox(req: SandboxExecRequest) -> dict[str, Any]:
    ws = get_workspace(req.project_id)
    try:
        return run_in_sandbox(ws, req.command, req.timeout_seconds, req.stdin_data)
    except CommandSecurityError as exc:
        raise HTTPException(status_code=403, detail=str(exc))


@app.get("/git/status", dependencies=[Depends(verify_worker_secret)])
async def get_git_status(project_id: str = Query(...)) -> dict[str, Any]:
    ws = get_workspace(project_id)
    return git_status_and_diff(ws)


@app.post("/git/checkpoint", dependencies=[Depends(verify_worker_secret)])
async def make_checkpoint(req: CheckpointRequest) -> dict[str, Any]:
    ws = get_workspace(req.project_id)
    return create_checkpoint(ws, req.message)


@app.post("/git/restore", dependencies=[Depends(verify_worker_secret)])
async def rollback_checkpoint(req: RestoreRequest) -> dict[str, Any]:
    ws = get_workspace(req.project_id)
    try:
        return restore_checkpoint(ws, req.commit_hash)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.get("/export/{project_id}", dependencies=[Depends(verify_worker_secret)])
async def export_project_zip(project_id: str):
    ws = get_workspace(project_id)
    fs = WorkspaceFS(ws)
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        for item in fs.list_files():
            rel = item["path"]
            full = ws / rel
            if full.is_file():
                zf.write(full, arcname=rel)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{project_id}.zip"'},
    )
