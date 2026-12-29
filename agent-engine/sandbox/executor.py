"""
Isolated execution sandbox for running untrusted generated code.
Supports Docker container isolation (when SANDBOX_MODE=docker and Docker is available)
and hardened local subprocess isolation with stripped secrets, timeouts, and output caps.
"""
from __future__ import annotations

import os
import shutil
import subprocess
import time
from pathlib import Path
from typing import Any

from tools.terminal import validate_command

MAX_OUTPUT_CHARS = 32_000
DEFAULT_TIMEOUT_SECONDS = 30

# Never leak host/worker secrets into the sandbox environment
SECRET_ENV_KEYS = {
    "AGENT_WORKER_SECRET",
    "SUPABASE_SERVICE_ROLE_KEY",
    "CLOUD_MODEL_API_KEY",
    "OPENAI_API_KEY",
    "GEMINI_API_KEY",
    "ANTHROPIC_API_KEY",
    "DATABASE_URL",
}


def _sanitized_env() -> dict[str, str]:
    env = {}
    for k, v in os.environ.items():
        if k.upper() in SECRET_ENV_KEYS or "SECRET" in k.upper() or "KEY" in k.upper() or "TOKEN" in k.upper():
            continue
        env[k] = v
    env["PYTHONDONTWRITEBYTECODE"] = "1"
    env["CI"] = "true"
    return env


def run_in_sandbox(
    workspace: Path,
    command: str,
    timeout_seconds: int = DEFAULT_TIMEOUT_SECONDS,
    stdin_data: str | None = None,
) -> dict[str, Any]:
    parts = validate_command(command)
    timeout = max(1, min(timeout_seconds, 120))
    sandbox_mode = os.getenv("SANDBOX_MODE", "local").lower()
    sandbox_image = os.getenv("SANDBOX_IMAGE", "devpilot-runner:latest")

    started = time.perf_counter()

    if sandbox_mode == "docker" and shutil.which("docker"):
        # Hardened disposable container: non-root, no network, memory/CPU/PID limits, no Docker socket
        docker_cmd = [
            "docker",
            "run",
            "--rm",
            "--network",
            "none",
            "--user",
            "1000:1000",
            "--cpus",
            "1",
            "--memory",
            "512m",
            "--pids-limit",
            "64",
            "--security-opt",
            "no-new-privileges",
            "-v",
            f"{workspace.resolve()}:/workspace",
            "-w",
            "/workspace",
            sandbox_image,
            *parts,
        ]
        exec_cmd = docker_cmd
        cwd = None
        env = _sanitized_env()
        mode_used = "docker"
    else:
        exec_cmd = parts
        cwd = str(workspace.resolve())
        env = _sanitized_env()
        mode_used = "isolated-subprocess"

    try:
        proc = subprocess.run(
            exec_cmd,
            cwd=cwd,
            env=env,
            input=stdin_data[:16_000] if stdin_data is not None else None,
            capture_output=True,
            text=True,
            timeout=timeout,
            shell=False,
            check=False,
        )
        duration_ms = int((time.perf_counter() - started) * 1000)
        return {
            "command": command,
            "exit_code": proc.returncode,
            "stdout": proc.stdout[:MAX_OUTPUT_CHARS],
            "stderr": proc.stderr[:MAX_OUTPUT_CHARS],
            "timed_out": False,
            "duration_ms": duration_ms,
            "sandbox_mode": mode_used,
        }
    except subprocess.TimeoutExpired as exc:
        duration_ms = int((time.perf_counter() - started) * 1000)
        return {
            "command": command,
            "exit_code": 124,
            "stdout": (exc.stdout or "")[:MAX_OUTPUT_CHARS] if isinstance(exc.stdout, str) else "",
            "stderr": f"Command timed out after {timeout}s.",
            "timed_out": True,
            "duration_ms": duration_ms,
            "sandbox_mode": mode_used,
        }
    except FileNotFoundError:
        duration_ms = int((time.perf_counter() - started) * 1000)
        return {
            "command": command,
            "exit_code": 127,
            "stdout": "",
            "stderr": f"Executable '{parts[0]}' not found in sandbox.",
            "timed_out": False,
            "duration_ms": duration_ms,
            "sandbox_mode": mode_used,
        }
