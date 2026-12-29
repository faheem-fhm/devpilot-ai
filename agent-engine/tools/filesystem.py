"""
Path-validated workspace filesystem tools for DevPilot AI.
All operations are strictly confined to the assigned project workspace root.
"""
from __future__ import annotations

import difflib
import os
from pathlib import Path
from typing import Any

MAX_FILE_BYTES = 250_000  # 250 KB read/write limit per file
MAX_LIST_FILES = 500
MAX_SEARCH_RESULTS = 50

PROTECTED_SEGMENTS = {".git", ".env", ".env.local", ".env.production", "id_rsa", "id_ed25519"}
IGNORED_DIRS = {".git", "node_modules", "__pycache__", ".next", ".venv", "venv", "dist", "build"}


class PathSecurityError(ValueError):
    """Raised when a path escapes the workspace or targets a protected file."""


class WorkspaceFS:
    def __init__(self, workspace_root: Path) -> None:
        self.root = workspace_root.resolve()
        self.root.mkdir(parents=True, exist_ok=True)

    def _resolve_safe(self, rel_path: str, allow_missing: bool = False) -> Path:
        if not rel_path or "\x00" in rel_path:
            raise PathSecurityError("Invalid or empty file path.")

        cleaned = rel_path.strip().lstrip("/\\")
        if not cleaned or cleaned in {".", ".."}:
            raise PathSecurityError("Cannot target workspace root directly.")

        # Reject Windows drive letters or UNC paths
        if ":" in cleaned.split("/")[0] or cleaned.startswith("\\\\"):
            raise PathSecurityError("Absolute or drive-qualified paths are not allowed.")

        candidate = (self.root / cleaned).resolve()
        if not candidate.is_relative_to(self.root):
            raise PathSecurityError(f"Path traversal blocked: {rel_path}")

        parts = set(candidate.relative_to(self.root).parts)
        if parts & PROTECTED_SEGMENTS or any(p.startswith(".env") for p in parts):
            raise PathSecurityError(f"Access to protected path blocked: {rel_path}")

        if not allow_missing and not candidate.exists():
            raise FileNotFoundError(f"File not found: {rel_path}")

        return candidate

    def list_files(self) -> list[dict[str, Any]]:
        results: list[dict[str, Any]] = []
        for dirpath, dirnames, filenames in os.walk(self.root):
            dirnames[:] = sorted(d for d in dirnames if d not in IGNORED_DIRS)
            for fname in sorted(filenames):
                if fname.startswith(".env"):
                    continue
                full = Path(dirpath) / fname
                rel = full.relative_to(self.root).as_posix()
                try:
                    size = full.stat().st_size
                except OSError:
                    size = 0
                results.append({"path": rel, "size": size, "type": "file"})
                if len(results) >= MAX_LIST_FILES:
                    return results
        return results

    def read_file(self, rel_path: str) -> str:
        target = self._resolve_safe(rel_path)
        if target.is_dir():
            raise PathSecurityError(f"Cannot read directory as file: {rel_path}")
        size = target.stat().st_size
        if size > MAX_FILE_BYTES:
            raise ValueError(f"File exceeds {MAX_FILE_BYTES} byte limit ({size} bytes).")
        return target.read_text(encoding="utf-8", errors="replace")

    def create_file(self, rel_path: str, content: str) -> dict[str, Any]:
        if len(content.encode("utf-8")) > MAX_FILE_BYTES:
            raise ValueError(f"Content exceeds {MAX_FILE_BYTES} byte limit.")
        target = self._resolve_safe(rel_path, allow_missing=True)
        existed = target.exists()
        old_content = target.read_text(encoding="utf-8", errors="replace") if existed else ""
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding="utf-8")
        diff = self._make_diff(rel_path, old_content, content)
        return {"path": rel_path, "created": not existed, "bytes": len(content.encode("utf-8")), "diff": diff}

    def edit_file(self, rel_path: str, new_content: str, old_snippet: str | None = None) -> dict[str, Any]:
        if len(new_content.encode("utf-8")) > MAX_FILE_BYTES:
            raise ValueError(f"Content exceeds {MAX_FILE_BYTES} byte limit.")
        target = self._resolve_safe(rel_path)
        old_content = target.read_text(encoding="utf-8", errors="replace")

        if old_snippet is not None:
            if old_snippet not in old_content:
                raise ValueError(f"Target snippet not found in {rel_path}.")
            updated = old_content.replace(old_snippet, new_content, 1)
        else:
            updated = new_content

        target.write_text(updated, encoding="utf-8")
        diff = self._make_diff(rel_path, old_content, updated)
        return {"path": rel_path, "bytes": len(updated.encode("utf-8")), "diff": diff}

    def delete_file(self, rel_path: str) -> dict[str, Any]:
        target = self._resolve_safe(rel_path)
        if target.is_dir():
            raise PathSecurityError("Directory deletion is not permitted.")
        old_content = target.read_text(encoding="utf-8", errors="replace")
        target.unlink()
        diff = self._make_diff(rel_path, old_content, "")
        return {"path": rel_path, "deleted": True, "diff": diff}

    def search_code(self, query: str) -> list[dict[str, Any]]:
        if not query or len(query) > 120:
            raise ValueError("Search query must be 1-120 characters.")
        matches: list[dict[str, Any]] = []
        q_lower = query.lower()
        for item in self.list_files():
            rel = item["path"]
            if item["size"] > MAX_FILE_BYTES:
                continue
            try:
                text = (self.root / rel).read_text(encoding="utf-8", errors="ignore")
            except OSError:
                continue
            for idx, line in enumerate(text.splitlines(), start=1):
                if q_lower in line.lower():
                    matches.append({"path": rel, "line": idx, "preview": line.strip()[:180]})
                    if len(matches) >= MAX_SEARCH_RESULTS:
                        return matches
        return matches

    @staticmethod
    def _make_diff(rel_path: str, old: str, new: str) -> str:
        lines = difflib.unified_diff(
            old.splitlines(keepends=True),
            new.splitlines(keepends=True),
            fromfile=f"a/{rel_path}",
            tofile=f"b/{rel_path}",
        )
        return "".join(lines)
