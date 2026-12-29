"""
Intent Detection & Task Classification for DevPilot AI.
Classifies incoming user questions into:
  - GENERATE -> CODING
  - DEBUG    -> FIX CODE
  - EXPLAIN  -> ANALYSIS
"""
from __future__ import annotations

from typing import Any

from models.cloud import route_model_json

CLASSIFIER_SYSTEM_PROMPT = """You are the DevPilot AI Intent Detector & Task Classifier.
Classify the user's request into exactly one of three task classes:
- GENERATE (route: CODING) -> creating new apps, features, files, endpoints, or tests
- DEBUG    (route: FIX CODE) -> fixing bugs, errors, failing tests, crashes, or broken behavior
- EXPLAIN  (route: ANALYSIS) -> explaining code, architecture, how something works, or reviewing without editing

Return ONLY valid JSON:
{
  "intent": "short_snake_case_intent",
  "task_class": "GENERATE" | "DEBUG" | "EXPLAIN",
  "route": "CODING" | "FIX CODE" | "ANALYSIS",
  "confidence": 0.95,
  "reasoning": "1 sentence explaining the classification"
}"""

ROUTE_MAP = {
    "GENERATE": "CODING",
    "DEBUG": "FIX CODE",
    "EXPLAIN": "ANALYSIS",
}


async def detect_intent_and_classify(
    prompt: str,
    existing_files: list[dict[str, Any]],
    provider: str | None = None,
    model: str | None = None,
) -> dict[str, Any]:
    file_list = ", ".join(f["path"] for f in existing_files[:25]) or "(empty workspace)"
    user_msg = f"Workspace files: {file_list}\nUser question: {prompt}"

    parsed, used = await route_model_json(CLASSIFIER_SYSTEM_PROMPT, user_msg, provider, model)
    if parsed and parsed.get("task_class") in ROUTE_MAP:
        tc = parsed["task_class"]
        return {
            "intent": str(parsed.get("intent", tc.lower())),
            "task_class": tc,
            "route": ROUTE_MAP[tc],
            "confidence": float(parsed.get("confidence", 0.9)),
            "reasoning": str(parsed.get("reasoning", "")),
            "provider": used,
        }

    # Deterministic keyword & context classifier fallback
    lower = prompt.lower().strip()
    explain_triggers = ("explain", "how does", "what does", "why does", "analyze", "summarize", "review", "describe")
    debug_triggers = ("fix", "bug", "error", "failing", "failed", "broken", "crash", "traceback", "debug", "repair", "issue")

    if any(lower.startswith(t) or f" {t} " in f" {lower} " for t in explain_triggers) and not any(
        w in lower for w in ("build", "create", "generate", "add", "implement")
    ):
        tc = "EXPLAIN"
        intent = "analyze_workspace"
        reasoning = "User is asking for an explanation or code analysis without requesting edits."
    elif any(t in lower for t in debug_triggers):
        tc = "DEBUG"
        intent = "repair_code_issue"
        reasoning = "User is reporting an error, bug, or failing behavior to fix."
    else:
        tc = "GENERATE"
        intent = "generate_implementation"
        reasoning = "User is requesting new code, features, or scaffolding."

    return {
        "intent": intent,
        "task_class": tc,
        "route": ROUTE_MAP[tc],
        "confidence": 0.92,
        "reasoning": reasoning,
        "provider": used,
    }
