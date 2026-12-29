"""
Task state & audit log management for DevPilot AI Agent Orchestrator.
"""
from __future__ import annotations

import asyncio
import time
import uuid
from dataclasses import dataclass, field
from typing import Any


@dataclass
class AgentTaskState:
    task_id: str
    project_id: str
    prompt: str
    status: str = "queued"  # queued | planning | awaiting_approval | coding | testing | debugging | completed | rejected | failed
    phase: str = "planner"
    step_count: int = 0
    max_steps: int = 12
    retry_count: int = 0
    provider_used: str = "ollama"
    plan: dict[str, Any] | None = None
    diffs: list[dict[str, Any]] = field(default_factory=list)
    tool_logs: list[dict[str, Any]] = field(default_factory=list)
    approval_event: asyncio.Event = field(default_factory=asyncio.Event)
    approved: bool | None = None
    created_at: float = field(default_factory=time.time)
    events: list[dict[str, Any]] = field(default_factory=list)
    subscribers: list[asyncio.Queue[dict[str, Any] | None]] = field(default_factory=list)

    def emit(self, event_type: str, data: dict[str, Any]) -> None:
        payload = {
            "type": event_type,
            "task_id": self.task_id,
            "timestamp": time.time(),
            "status": self.status,
            "phase": self.phase,
            "step_count": self.step_count,
            "data": data,
        }
        self.events.append(payload)
        for q in self.subscribers:
            q.put_nowait(payload)

    def close_stream(self) -> None:
        for q in self.subscribers:
            q.put_nowait(None)


class TaskRegistry:
    def __init__(self) -> None:
        self._tasks: dict[str, AgentTaskState] = {}

    def create(self, project_id: str, prompt: str, max_steps: int = 12) -> AgentTaskState:
        tid = f"task_{uuid.uuid4().hex[:12]}"
        state = AgentTaskState(task_id=tid, project_id=project_id, prompt=prompt, max_steps=max_steps)
        self._tasks[tid] = state
        return state

    def get(self, task_id: str) -> AgentTaskState | None:
        return self._tasks.get(task_id)


REGISTRY = TaskRegistry()
