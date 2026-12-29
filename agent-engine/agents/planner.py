"""
Planner agent: clarifies requirements, identifies assumptions, and produces a structured JSON plan.
"""
from __future__ import annotations

from typing import Any

from models.cloud import route_model_json

PLANNER_SYSTEM_PROMPT = """You are the DevPilot AI Planner Agent.
Analyze the user's coding request and the existing workspace files.
Return ONLY valid JSON matching this schema:
{
  "summary": "1-2 sentence overview of what will be built or modified",
  "assumptions": ["assumption 1", "assumption 2"],
  "affected_files": ["path/to/file1.py", "path/to/file2.py"],
  "steps": [
    {"id": 1, "title": "Short step title", "description": "What this step does", "consequential": false}
  ],
  "requires_approval": true,
  "test_command": "python -m unittest discover -s tests"
}
Keep steps concise (3-6 steps). Mark consequential=true for multi-file scaffolding, deletions, or dependency installs."""


async def run_planner(
    prompt: str,
    existing_files: list[dict[str, Any]],
    provider: str | None = None,
    model: str | None = None,
) -> tuple[dict[str, Any], str]:
    file_list = ", ".join(f["path"] for f in existing_files[:40]) or "(empty workspace)"
    user_msg = f"Workspace files: {file_list}\n\nUser request: {prompt}"

    parsed, used = await route_model_json(PLANNER_SYSTEM_PROMPT, user_msg, provider, model)
    if parsed and isinstance(parsed.get("steps"), list):
        return parsed, used

    # Deterministic structured fallback when no external LLM is running
    lower = prompt.lower()
    if "api" in lower or "fastapi" in lower or "student" in lower or "backend" in lower:
        plan = {
            "summary": f"Scaffold and verify a modular Python service for: {prompt[:120]}",
            "assumptions": [
                "Use standard-library / lightweight Python modules for zero-dependency sandbox execution.",
                "Include automated unit tests and run them inside the isolated sandbox.",
            ],
            "affected_files": ["app.py", "models.py", "tests/test_app.py", "README.md"],
            "steps": [
                {"id": 1, "title": "Define data models & validation", "description": "Create models.py with typed schemas and input validation.", "consequential": False},
                {"id": 2, "title": "Implement core service logic", "description": "Create app.py with CRUD operations and error handling.", "consequential": True},
                {"id": 3, "title": "Write automated unit tests", "description": "Create tests/test_app.py covering happy paths and edge cases.", "consequential": False},
                {"id": 4, "title": "Run tests in isolated sandbox", "description": "Execute unittest suite and inspect stdout/stderr.", "consequential": False},
            ],
            "requires_approval": True,
            "test_command": "python -m unittest discover -s tests -v",
        }
    elif "fix" in lower or "edit" in lower or "update" in lower or "refactor" in lower:
        target = existing_files[0]["path"] if existing_files else "app.py"
        plan = {
            "summary": f"Inspect workspace and apply targeted improvements for: {prompt[:120]}",
            "assumptions": ["Preserve existing public interfaces and verify with sandbox tests."],
            "affected_files": [target],
            "steps": [
                {"id": 1, "title": "Inspect existing workspace files", "description": f"Read {target} and related modules.", "consequential": False},
                {"id": 2, "title": "Apply bounded code edit", "description": f"Update {target} with requested behavior.", "consequential": True},
                {"id": 3, "title": "Verify in sandbox", "description": "Run tests or syntax checks in isolated sandbox.", "consequential": False},
            ],
            "requires_approval": True,
            "test_command": "python -m unittest discover -s tests -v" if any("test" in f["path"] for f in existing_files) else f"python -m py_compile {target}",
        }
    else:
        plan = {
            "summary": f"Build a clean, tested implementation for: {prompt[:120]}",
            "assumptions": [
                "Generate modular, well-documented code with input validation.",
                "Verify execution inside the isolated sandbox before presenting diffs.",
            ],
            "affected_files": ["main.py", "tests/test_main.py", "README.md"],
            "steps": [
                {"id": 1, "title": "Create core implementation", "description": "Scaffold main.py with clean modular functions.", "consequential": True},
                {"id": 2, "title": "Add automated test suite", "description": "Create tests/test_main.py to verify behavior.", "consequential": False},
                {"id": 3, "title": "Execute & verify in sandbox", "description": "Run unit tests and capture output.", "consequential": False},
            ],
            "requires_approval": True,
            "test_command": "python -m unittest discover -s tests -v",
        }

    return plan, used
