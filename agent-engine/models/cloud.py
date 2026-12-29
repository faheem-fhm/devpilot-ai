"""
Hosted Cloud Model API adapter & unified Model Router for DevPilot AI.
Credentials are kept strictly server-side.
"""
from __future__ import annotations

import os
from typing import Any

import httpx

from models.ollama import call_ollama, extract_json


async def call_cloud_model(
    system_prompt: str,
    user_prompt: str,
    model: str | None = None,
    timeout: float = 45.0,
) -> str | None:
    api_key = os.getenv("CLOUD_MODEL_API_KEY", "").strip()
    if not api_key:
        return None

    base_url = os.getenv("CLOUD_MODEL_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    chosen_model = model or os.getenv("CLOUD_MODEL_NAME", "gpt-4o-mini")

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    payload: dict[str, Any] = {
        "model": chosen_model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        "temperature": 0.2,
        "response_format": {"type": "json_object"},
    }

    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            resp = await client.post(f"{base_url}/chat/completions", headers=headers, json=payload)
            if resp.status_code != 200:
                return None
            data = resp.json()
            return data["choices"][0]["message"]["content"]
    except Exception:
        return None


async def route_model_json(
    system_prompt: str,
    user_prompt: str,
    provider_override: str | None = None,
    model_override: str | None = None,
) -> tuple[dict[str, Any] | None, str]:
    """
    Routes to Ollama or Cloud API based on configuration and returns (parsed_json, provider_used).
    Returns (None, 'builtin-fallback') if no external provider is reachable.
    """
    provider = (provider_override or os.getenv("AI_PROVIDER", "ollama")).lower()

    if provider == "cloud":
        raw = await call_cloud_model(system_prompt, user_prompt, model=model_override)
        parsed = extract_json(raw)
        if parsed:
            return parsed, "cloud"
        # Fallback to Ollama if cloud fails
        raw_ol = await call_ollama(system_prompt, user_prompt, model=model_override)
        parsed_ol = extract_json(raw_ol)
        if parsed_ol:
            return parsed_ol, "ollama-fallback"
    elif provider == "ollama":
        raw_ol = await call_ollama(system_prompt, user_prompt, model=model_override)
        parsed_ol = extract_json(raw_ol)
        if parsed_ol:
            return parsed_ol, "ollama"
        # Fallback to Cloud if key is set
        raw = await call_cloud_model(system_prompt, user_prompt, model=model_override)
        parsed = extract_json(raw)
        if parsed:
            return parsed, "cloud-fallback"

    return None, "builtin-fallback"
