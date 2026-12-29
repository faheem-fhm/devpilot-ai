"""
Controlled Agent Orchestrator for DevPilot AI:
User Question
  -> Intent Detection
  -> Task Classification (GENERATE -> CODING | DEBUG -> FIX CODE | EXPLAIN -> ANALYSIS)
  -> Code Validator
  -> Execution Engine
  -> Test & Verification (with bounded Debugger retry)
  -> Final Response & Git Checkpoint
"""
from __future__ import annotations

import asyncio
import time
from pathlib import Path
from typing import Any

from agents.classifier import detect_intent_and_classify
from agents.coder import run_coder
from agents.debugger import run_debugger
from agents.explainer import run_analysis
from agents.planner import run_planner
from agents.validator import validate_operations
from core.state import AgentTaskState
from sandbox.executor import run_in_sandbox
from tools.filesystem import WorkspaceFS
from tools.git_tools import create_checkpoint, ensure_git_repo, git_status_and_diff


async def execute_agent_loop(
    task: AgentTaskState,
    workspace: Path,
    provider: str | None = None,
    model: str | None = None,
    auto_approve: bool = False,
) -> None:
    fs = WorkspaceFS(workspace)
    ensure_git_repo(workspace)
    max_retries = 2

    try:
        # 1. INTENT DETECTION & TASK CLASSIFICATION
        task.status = "classifying"
        task.phase = "intent_detection"
        task.step_count += 1
        task.emit("status", {"message": "Detecting user intent and classifying task..."})

        existing_files = fs.list_files()
        classification = await detect_intent_and_classify(task.prompt, existing_files, provider, model)
        task_class = classification["task_class"]  # GENERATE | DEBUG | EXPLAIN
        route = classification["route"]            # CODING | FIX CODE | ANALYSIS

        task.phase = "task_classification"
        task.emit("classification", classification)

        # Read workspace snapshots for context
        snapshots: dict[str, str] = {}
        for item in existing_files[:8]:
            try:
                snapshots[item["path"]] = fs.read_file(item["path"])
            except Exception:
                pass

        # BRANCH C: EXPLAIN -> ANALYSIS (read-only, no destructive edits)
        if task_class == "EXPLAIN":
            task.status = "analyzing"
            task.phase = "analysis"
            task.step_count += 1
            task.emit("status", {"message": "Running code analysis on workspace files..."})

            analysis, used_provider = await run_analysis(task.prompt, snapshots, provider, model)
            task.provider_used = used_provider

            # CODE VALIDATOR (syntax check on existing workspace files)
            task.phase = "code_validator"
            task.step_count += 1
            existing_ops = [{"tool": "create_file", "path": p, "content": c} for p, c in snapshots.items()]
            validation = validate_operations(existing_ops, fs)
            task.emit("validation", validation)

            # TEST & VERIFICATION (run existing tests if present)
            has_tests = any("test" in f["path"] for f in existing_files)
            if has_tests:
                task.phase = "test_verification"
                task.step_count += 1
                task.emit("status", {"message": "Running existing tests for verification..."})
                exec_res = run_in_sandbox(workspace, "python -m unittest discover -s tests -v", timeout_seconds=30)
                task.emit("terminal", exec_res)

            findings_text = "\n".join(f"- {item}" for item in analysis.get("findings", []))
            final_msg = f"{analysis.get('summary', '')}\n\n{findings_text}".strip()

            git_info = git_status_and_diff(workspace)
            task.status = "completed"
            task.phase = "final_response"
            task.emit(
                "completed",
                {
                    "summary": final_msg,
                    "classification": classification,
                    "validation": validation,
                    "checkpoints": git_info["checkpoints"],
                    "files": fs.list_files(),
                    "diffs": [],
                },
            )
            return

        # BRANCH A & B: GENERATE -> CODING | DEBUG -> FIX CODE
        # 2. PLANNER
        task.status = "planning"
        task.phase = "planner"
        task.step_count += 1
        task.emit("status", {"message": f"Planning {route} workflow..."})

        plan, used_provider = await run_planner(task.prompt, existing_files, provider, model)
        task.provider_used = used_provider
        task.plan = plan
        task.emit("plan", {"plan": plan, "provider": used_provider, "classification": classification})

        # 3. APPROVAL GATE (for consequential actions)
        if plan.get("requires_approval", True) and not auto_approve:
            task.status = "awaiting_approval"
            task.phase = "approval_gate"
            task.emit(
                "approval_required",
                {
                    "message": "Review the proposed plan and affected files before the agent modifies the workspace.",
                    "affected_files": plan.get("affected_files", []),
                    "test_command": plan.get("test_command"),
                },
            )
            try:
                await asyncio.wait_for(task.approval_event.wait(), timeout=300.0)
            except asyncio.TimeoutError:
                task.status = "rejected"
                task.emit("error", {"message": "Approval timed out after 5 minutes."})
                task.close_stream()
                return

            if not task.approved:
                task.status = "rejected"
                task.emit("rejected", {"message": "User rejected the proposed plan. No files were modified."})
                task.close_stream()
                return

        pre_ckpt = create_checkpoint(workspace, f"pre-agent: {task.prompt[:60]}")
        task.emit("checkpoint", {"checkpoint": pre_ckpt, "kind": "pre-edit"})

        # 4. CODING / FIX CODE
        task.status = "coding"
        task.phase = "fix_code" if task_class == "DEBUG" else "coding"
        task.step_count += 1
        task.emit("status", {"message": f"Executing {route} stage..."})

        coder_out, _ = await run_coder(task.prompt, plan, snapshots, provider, model)
        operations: list[dict[str, Any]] = coder_out.get("operations", [])

        # 5. CODE VALIDATOR (syntax, path safety, secret-leak check BEFORE execution)
        task.phase = "code_validator"
        task.step_count += 1
        task.emit("status", {"message": "Validating generated code (syntax, paths, secrets)..."})
        validation = validate_operations(operations, fs)
        task.emit("validation", validation)

        # 6. EXECUTION ENGINE (apply validated file operations)
        task.phase = "execution_engine"
        for op in operations:
            if task.step_count >= task.max_steps:
                task.emit("warning", {"message": f"Reached MAX_AGENT_STEPS ({task.max_steps}). Stopping tool execution."})
                break
            task.step_count += 1
            tool_name = op.get("tool", "")
            rel_path = op.get("path", "")
            t0 = time.perf_counter()

            try:
                if tool_name == "create_file":
                    res = fs.create_file(rel_path, op.get("content", ""))
                elif tool_name == "edit_file":
                    res = fs.edit_file(rel_path, op.get("content", ""), op.get("old_snippet"))
                else:
                    raise ValueError(f"Tool '{tool_name}' is not permitted in automated coder loop.")

                dur = int((time.perf_counter() - t0) * 1000)
                log_entry = {
                    "tool": tool_name,
                    "path": rel_path,
                    "outcome": "success",
                    "duration_ms": dur,
                    "bytes": res.get("bytes", 0),
                }
                task.tool_logs.append(log_entry)
                task.diffs.append({"path": rel_path, "diff": res.get("diff", "")})
                task.emit("tool_result", {**log_entry, "diff": res.get("diff", "")})
            except Exception as exc:
                dur = int((time.perf_counter() - t0) * 1000)
                log_entry = {"tool": tool_name, "path": rel_path, "outcome": "blocked", "error": str(exc), "duration_ms": dur}
                task.tool_logs.append(log_entry)
                task.emit("tool_result", log_entry)

        # 7. TEST & VERIFICATION (+ bounded DEBUG retry)
        test_cmd = coder_out.get("test_command") or plan.get("test_command") or ""
        if test_cmd:
            for attempt in range(max_retries + 1):
                if task.step_count >= task.max_steps:
                    break
                task.status = "testing"
                task.phase = "test_verification"
                task.step_count += 1
                task.emit("status", {"message": f"Test & Verification in sandbox: {test_cmd}"})

                exec_res = run_in_sandbox(workspace, test_cmd, timeout_seconds=30)
                task.tool_logs.append(
                    {
                        "tool": "run_tests",
                        "command": test_cmd,
                        "outcome": "success" if exec_res["exit_code"] == 0 else "failed",
                        "exit_code": exec_res["exit_code"],
                        "duration_ms": exec_res["duration_ms"],
                    }
                )
                task.emit("terminal", exec_res)

                if exec_res["exit_code"] == 0:
                    break

                if attempt < max_retries:
                    task.status = "debugging"
                    task.phase = "fix_code"
                    task.retry_count += 1
                    task.emit("status", {"message": f"Verification failed (exit {exec_res['exit_code']}). Running Fix Code (retry {attempt + 1}/{max_retries})..."})

                    current_snaps = {}
                    for item in fs.list_files()[:6]:
                        try:
                            current_snaps[item["path"]] = fs.read_file(item["path"])
                        except Exception:
                            pass

                    dbg_out, _ = await run_debugger(
                        test_cmd,
                        exec_res.get("stdout", ""),
                        exec_res.get("stderr", ""),
                        current_snaps,
                        provider,
                        model,
                    )
                    if not dbg_out or not dbg_out.get("operations"):
                        task.emit("warning", {"message": "Debugger could not produce an automated patch; review terminal output."})
                        break

                    for dop in dbg_out["operations"]:
                        if dop.get("tool") == "create_file":
                            dres = fs.create_file(dop["path"], dop.get("content", ""))
                            task.diffs.append({"path": dop["path"], "diff": dres.get("diff", "")})
                            task.emit("tool_result", {"tool": "debugger_patch", "path": dop["path"], "outcome": "success", "diff": dres.get("diff", "")})
                    test_cmd = dbg_out.get("retry_command") or test_cmd

        # 8. FINAL RESPONSE & CHECKPOINT
        post_ckpt = create_checkpoint(workspace, f"agent: {task.prompt[:60]}")
        git_info = git_status_and_diff(workspace)
        task.status = "completed"
        task.phase = "final_response"
        task.emit(
            "completed",
            {
                "summary": coder_out.get("notes", "Task completed and verified."),
                "classification": classification,
                "validation": validation,
                "checkpoint": post_ckpt,
                "checkpoints": git_info["checkpoints"],
                "files": fs.list_files(),
                "diffs": task.diffs,
            },
        )
    except Exception as exc:
        task.status = "failed"
        task.emit("error", {"message": str(exc)})
    finally:
        task.close_stream()
