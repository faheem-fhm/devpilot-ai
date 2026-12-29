"""
Code Validator stage for DevPilot AI.
Validates proposed operations (syntax, JSON structure, path safety, and secret-leak checks)
before execution in the sandbox.
"""
from __future__ import annotations

import ast
import json
import re
from typing import Any

from tools.filesystem import WorkspaceFS

SECRET_PATTERNS = [
    re.compile(r"sk-[a-zA-Z0-9]{20,}"),
    re.compile(r"ghp_[a-zA-Z0-9]{20,}"),
    re.compile(r"AGENT_WORKER_SECRET\s*=\s*['\"][^'\"]+['\"]"),
]


def validate_operations(
    operations: list[dict[str, Any]],
    fs: WorkspaceFS,
) -> dict[str, Any]:
    checked: list[dict[str, Any]] = []
    issues: list[str] = []

    for op in operations:
        rel_path = str(op.get("path", ""))
        content = str(op.get("content", ""))
        op_issues: list[str] = []

        # 1. Path safety validation
        try:
            fs._resolve_safe(rel_path, allow_missing=True)
        except Exception as exc:
            op_issues.append(f"Path check failed: {exc}")

        # 2. Language-specific syntax validation
        if rel_path.endswith(".py") and content.strip():
            try:
                ast.parse(content, filename=rel_path)
            except SyntaxError as exc:
                op_issues.append(f"Python SyntaxError at line {exc.lineno}: {exc.msg}")
        elif rel_path.endswith(".json") and content.strip():
            try:
                json.loads(content)
            except json.JSONDecodeError as exc:
                op_issues.append(f"Invalid JSON: {exc.msg}")

        # 3. Secret leak check
        for pat in SECRET_PATTERNS:
            if pat.search(content):
                op_issues.append("Potential hardcoded secret detected in generated code.")
                break

        if op_issues:
            issues.extend(f"{rel_path}: {msg}" for msg in op_issues)

        checked.append(
            {
                "path": rel_path,
                "valid": len(op_issues) == 0,
                "issues": op_issues,
            }
        )

    return {
        "passed": len(issues) == 0,
        "checked_count": len(checked),
        "checked_files": checked,
        "issues": issues,
    }
