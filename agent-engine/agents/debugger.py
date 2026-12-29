"""
Debugger agent: inspects sandbox stdout/stderr failures and proposes bounded repairs.
"""
from __future__ import annotations

from typing import Any

from models.cloud import route_model_json

DEBUGGER_SYSTEM_PROMPT = """You are the DevPilot AI Debugger Agent.
Analyze the failing command output (stdout/stderr) and relevant source files.
Return ONLY valid JSON with a bounded fix:
{
  "diagnosis": "Root cause explanation",
  "operations": [
    {"tool": "create_file", "path": "relative/path.py", "content": "fixed full file content"}
  ],
  "retry_command": "python -m unittest discover -s tests -v"
}"""


async def run_debugger(
    command: str,
    stdout: str,
    stderr: str,
    file_snapshots: dict[str, str],
    provider: str | None = None,
    model: str | None = None,
) -> tuple[dict[str, Any] | None, str]:
    context_str = "\n\n".join(
        f"--- {path} ---\n{content[:3000]}" for path, content in list(file_snapshots.items())[:5]
    )
    user_msg = (
        f"Failing command: {command}\n\n"
        f"STDOUT:\n{stdout[:2000]}\n\n"
        f"STDERR:\n{stderr[:2000]}\n\n"
        f"Files:\n{context_str}"
    )
    parsed, used = await route_model_json(DEBUGGER_SYSTEM_PROMPT, user_msg, provider, model)
    return parsed, used
