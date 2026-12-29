"""
Approved command validator for DevPilot AI.
Never executes through a shell; validates executable and arguments against an allowlist.
"""
from __future__ import annotations

import shlex
from typing import Sequence

ALLOWED_COMMANDS = {
    "python",
    "python3",
    "pytest",
    "node",
    "npm",
    "npx",
    "git",
    "ls",
    "cat",
    "echo",
    "pwd",
}

FORBIDDEN_TOKENS = ("&&", "||", ";", "|", ">", "<", "`", "$(", "\n", "\r")
FORBIDDEN_SUBCOMMANDS = {
    ("rm", "-rf"),
    ("git", "push"),
    ("git", "remote"),
    ("npm", "publish"),
}


class CommandSecurityError(ValueError):
    """Raised when a command fails allowlist or injection validation."""


def validate_command(command: str) -> list[str]:
    if not command or not command.strip():
        raise CommandSecurityError("Command cannot be empty.")

    for tok in FORBIDDEN_TOKENS:
        if tok in command:
            raise CommandSecurityError(f"Shell operator '{tok}' is not permitted in sandbox commands.")

    try:
        parts = shlex.split(command, posix=True)
    except ValueError as exc:
        raise CommandSecurityError(f"Malformed command syntax: {exc}") from exc

    if not parts:
        raise CommandSecurityError("Empty command.")

    exe = parts[0].lower()
    if exe not in ALLOWED_COMMANDS:
        raise CommandSecurityError(
            f"Command '{exe}' is not on the sandbox allowlist: {sorted(ALLOWED_COMMANDS)}"
        )

    if len(parts) >= 2 and (exe, parts[1].lower()) in FORBIDDEN_SUBCOMMANDS:
        raise CommandSecurityError(f"Subcommand '{exe} {parts[1]}' is restricted.")

    return parts


def is_consequential_command(parts: Sequence[str]) -> bool:
    """Package installs or destructive actions require user approval."""
    if not parts:
        return False
    joined = " ".join(p.lower() for p in parts[:3])
    return any(k in joined for k in ("npm install", "npm i ", "pip install", "npx ", "git reset"))
