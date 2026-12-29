"""
Scoped Git tools for workspace diffs, checkpoints, and rollback.
"""
from __future__ import annotations

import re
import subprocess
from pathlib import Path
from typing import Any

COMMIT_RE = re.compile(r"^[a-fA-F0-9]{7,40}$")


def _run_git(workspace: Path, args: list[str]) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["git", *args],
        cwd=str(workspace),
        capture_output=True,
        text=True,
        timeout=15,
        check=False,
    )


def ensure_git_repo(workspace: Path) -> None:
    if (workspace / ".git").exists():
        return
    _run_git(workspace, ["init"])
    _run_git(workspace, ["config", "user.name", "DevPilot Agent"])
    _run_git(workspace, ["config", "user.email", "agent@devpilot.local"])
    gitignore = workspace / ".gitignore"
    if not gitignore.exists():
        gitignore.write_text("node_modules/\n__pycache__/\n.env\n.env.*\n", encoding="utf-8")
    _run_git(workspace, ["add", "."])
    _run_git(workspace, ["commit", "-m", "chore: initial workspace checkpoint", "--allow-empty"])


def git_status_and_diff(workspace: Path) -> dict[str, Any]:
    ensure_git_repo(workspace)
    status = _run_git(workspace, ["status", "--short"])
    diff = _run_git(workspace, ["diff"])
    log = _run_git(workspace, ["log", "-n", "10", "--pretty=format:%H|%s|%ai"])
    checkpoints = []
    for line in log.stdout.splitlines():
        parts = line.split("|", 2)
        if len(parts) == 3:
            checkpoints.append({"hash": parts[0][:8], "full_hash": parts[0], "message": parts[1], "timestamp": parts[2]})
    return {
        "status": status.stdout.strip(),
        "diff": diff.stdout[:50_000],
        "checkpoints": checkpoints,
    }


def create_checkpoint(workspace: Path, message: str) -> dict[str, Any]:
    ensure_git_repo(workspace)
    safe_msg = (message or "checkpoint")[:120].replace("\n", " ")
    _run_git(workspace, ["add", "-A"])
    commit = _run_git(workspace, ["commit", "-m", safe_msg, "--allow-empty"])
    head = _run_git(workspace, ["rev-parse", "HEAD"])
    return {
        "hash": head.stdout.strip()[:8],
        "full_hash": head.stdout.strip(),
        "message": safe_msg,
        "output": (commit.stdout + commit.stderr).strip(),
    }


def restore_checkpoint(workspace: Path, commit_hash: str) -> dict[str, Any]:
    ensure_git_repo(workspace)
    if not COMMIT_RE.match(commit_hash):
        raise ValueError("Invalid checkpoint commit hash.")
    res = _run_git(workspace, ["reset", "--hard", commit_hash])
    if res.returncode != 0:
        raise RuntimeError(res.stderr.strip() or "Failed to restore checkpoint.")
    return {"restored": commit_hash, "output": res.stdout.strip()}
