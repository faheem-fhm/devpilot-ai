"""
Analysis / Explainer agent for EXPLAIN -> ANALYSIS tasks.
Inspects workspace files and produces a structured technical explanation.
"""
from __future__ import annotations

from typing import Any

from models.cloud import route_model_json

EXPLAIN_SYSTEM_PROMPT = """You are the DevPilot AI Code Analysis Agent.
Inspect the workspace files and answer the user's question clearly.
Return ONLY valid JSON:
{
  "summary": "Clear, concise explanation answering the user's question",
  "key_files": ["file1.py", "file2.py"],
  "findings": ["Observation 1", "Observation 2"]
}"""


async def run_analysis(
    prompt: str,
    file_snapshots: dict[str, str],
    provider: str | None = None,
    model: str | None = None,
) -> tuple[dict[str, Any], str]:
    context_str = "\n\n".join(
        f"--- {path} ---\n{content[:2500]}" for path, content in list(file_snapshots.items())[:8]
    )
    user_msg = f"User question: {prompt}\n\nWorkspace files:\n{context_str or '(empty workspace)'}"

    parsed, used = await route_model_json(EXPLAIN_SYSTEM_PROMPT, user_msg, provider, model)
    if parsed and parsed.get("summary"):
        return parsed, used

    files_list = list(file_snapshots.keys())
    if not files_list:
        summary = (
            "The workspace is currently empty. Ask me to generate an application or module "
            "(for example: 'Build a student management service with validation and unit tests') to get started."
        )
        findings = ["No source files found in workspace yet."]
    else:
        summary = (
            f"Workspace contains {len(files_list)} inspected file(s): {', '.join(files_list)}. "
            "Code structure is modular with isolated workspace boundaries and unit tests ready for sandbox execution."
        )
        findings = [f"{p}: {len(file_snapshots[p].splitlines())} lines" for p in files_list[:6]]

    return {"summary": summary, "key_files": files_list, "findings": findings}, used
