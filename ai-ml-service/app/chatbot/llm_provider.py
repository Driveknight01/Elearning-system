import asyncio
import logging
import re
import time
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)

_THINK_BLOCK_RE = re.compile(r"<think>[\s\S]*?</think>\s*", flags=re.IGNORECASE)

GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta/models"

OPENAI_COMPAT_ENDPOINTS: Dict[str, str] = {
    "groq": "https://api.groq.com/openai/v1/chat/completions",
    "cerebras": "https://api.cerebras.ai/v1/chat/completions",
    "openrouter": "https://openrouter.ai/api/v1/chat/completions",
    "deepseek": "https://api.deepseek.com/v1/chat/completions",
    "openai": "https://api.openai.com/v1/chat/completions",
}

# In-memory circuit breakers:
# - _cooldown_until: maps "provider:model" -> monotonic timestamp when cooldown expires
# - _provider_cooldown_until: maps "provider" -> monotonic timestamp when provider-level busy cooldown expires
_cooldown_until: Dict[str, float] = {}
_provider_cooldown_until: Dict[str, float] = {}


@dataclass
class CandidateTarget:
    provider: str
    model: str
    api_key: str
    base_url: str = ""
    extra_headers: Dict[str, str] = field(default_factory=dict)

    @property
    def cache_key(self) -> str:
        return f"{self.provider}:{self.model}"


@dataclass
class LLMCallResult:
    text: str
    provider: str
    model: str


def reset_cooldowns() -> None:
    """Clear in-memory model & provider cooldowns (useful for testing)."""
    _cooldown_until.clear()
    _provider_cooldown_until.clear()


def _is_valid_api_key(key: Optional[str]) -> bool:
    cleaned = (key or "").strip()
    if not cleaned:
        return False
    lower = cleaned.lower()
    if lower.startswith("your_") or lower in ("changeme", "placeholder", "none"):
        return False
    return True


def _is_in_cooldown(cache_key: str) -> bool:
    return time.monotonic() < _cooldown_until.get(cache_key, 0.0)


def _is_provider_in_cooldown(provider: str) -> bool:
    return time.monotonic() < _provider_cooldown_until.get(provider, 0.0)


def _mark_cooldown(cache_key: str, seconds: int) -> None:
    if seconds > 0:
        _cooldown_until[cache_key] = time.monotonic() + seconds


def _mark_provider_cooldown(provider: str, seconds: int) -> None:
    if seconds > 0:
        _provider_cooldown_until[provider] = time.monotonic() + seconds


def _split_csv(raw: Optional[str]) -> List[str]:
    if not raw:
        return []
    return [item.strip() for item in raw.split(",") if item.strip()]


def _normalize_custom_chat_url(base_url: str) -> str:
    cleaned = base_url.strip().rstrip("/")
    if not cleaned:
        return ""
    if cleaned.endswith("/chat/completions"):
        return cleaned
    return f"{cleaned}/chat/completions"


def build_candidate_chain(
    prefer_premium_gemini: bool = False,
    exclude_providers: Optional[set[str]] = None,
) -> List[CandidateTarget]:
    """
    Build the ordered list of configured LLM targets across all enabled providers
    according to settings.LLM_PROVIDER_ORDER.
    """
    excluded = {p.lower() for p in (exclude_providers or set())}
    provider_order = _split_csv(settings.LLM_PROVIDER_ORDER.lower())
    if not provider_order:
        provider_order = ["gemini", "groq", "cerebras", "openrouter", "deepseek", "openai", "custom"]

    candidates: List[CandidateTarget] = []
    seen: set[str] = set()

    def _add(target: CandidateTarget) -> None:
        if not target.model or target.cache_key in seen:
            return
        seen.add(target.cache_key)
        candidates.append(target)

    for provider in provider_order:
        if provider in excluded:
            continue
        if provider == "gemini" and _is_valid_api_key(settings.GEMINI_API_KEY):
            api_key = settings.GEMINI_API_KEY.strip()
            primary = (settings.GEMINI_PREMIUM_MODEL if prefer_premium_gemini else settings.GEMINI_MODEL).strip()
            secondary = (settings.GEMINI_MODEL if prefer_premium_gemini else settings.GEMINI_PREMIUM_MODEL).strip()
            models = [primary, secondary, *_split_csv(settings.GEMINI_FALLBACK_MODELS)]
            for model in models:
                if model:
                    _add(CandidateTarget(provider="gemini", model=model, api_key=api_key, base_url=GEMINI_API_BASE))

        elif provider == "groq" and _is_valid_api_key(settings.GROQ_API_KEY):
            api_key = settings.GROQ_API_KEY.strip()
            for model in (settings.GROQ_MODEL.strip(), settings.GROQ_FALLBACK_MODEL.strip()):
                if model:
                    _add(
                        CandidateTarget(
                            provider="groq",
                            model=model,
                            api_key=api_key,
                            base_url=OPENAI_COMPAT_ENDPOINTS["groq"],
                        )
                    )

        elif provider == "cerebras" and _is_valid_api_key(settings.CEREBRAS_API_KEY):
            api_key = settings.CEREBRAS_API_KEY.strip()
            if settings.CEREBRAS_MODEL.strip():
                _add(
                    CandidateTarget(
                        provider="cerebras",
                        model=settings.CEREBRAS_MODEL.strip(),
                        api_key=api_key,
                        base_url=OPENAI_COMPAT_ENDPOINTS["cerebras"],
                    )
                )

        elif provider == "openrouter" and _is_valid_api_key(settings.OPENROUTER_API_KEY):
            api_key = settings.OPENROUTER_API_KEY.strip()
            headers = {
                "HTTP-Referer": "https://smartflash.local",
                "X-Title": "ELearner EMind",
            }
            for model in (settings.OPENROUTER_MODEL.strip(), settings.OPENROUTER_FALLBACK_MODEL.strip()):
                if model:
                    _add(
                        CandidateTarget(
                            provider="openrouter",
                            model=model,
                            api_key=api_key,
                            base_url=OPENAI_COMPAT_ENDPOINTS["openrouter"],
                            extra_headers=headers,
                        )
                    )

        elif provider == "deepseek" and _is_valid_api_key(settings.DEEPSEEK_API_KEY):
            api_key = settings.DEEPSEEK_API_KEY.strip()
            if settings.DEEPSEEK_MODEL.strip():
                _add(
                    CandidateTarget(
                        provider="deepseek",
                        model=settings.DEEPSEEK_MODEL.strip(),
                        api_key=api_key,
                        base_url=OPENAI_COMPAT_ENDPOINTS["deepseek"],
                    )
                )

        elif provider == "openai" and _is_valid_api_key(settings.OPENAI_API_KEY):
            api_key = settings.OPENAI_API_KEY.strip()
            if settings.OPENAI_MODEL.strip():
                _add(
                    CandidateTarget(
                        provider="openai",
                        model=settings.OPENAI_MODEL.strip(),
                        api_key=api_key,
                        base_url=OPENAI_COMPAT_ENDPOINTS["openai"],
                    )
                )

        elif provider == "custom":
            url = _normalize_custom_chat_url(settings.CUSTOM_LLM_BASE_URL)
            model = settings.CUSTOM_LLM_MODEL.strip()
            if url and model:
                _add(
                    CandidateTarget(
                        provider="custom",
                        model=model,
                        api_key=(settings.CUSTOM_LLM_API_KEY or "").strip(),
                        base_url=url,
                    )
                )

    return candidates


def has_any_configured_provider() -> bool:
    return len(build_candidate_chain()) > 0


async def _call_gemini(
    client: httpx.AsyncClient,
    target: CandidateTarget,
    system_prompt: str,
    messages: List[Dict[str, str]],
    temperature: float,
    top_p: float,
    max_tokens: int,
    json_mode: bool,
    allow_retry: bool,
) -> tuple[Optional[str], bool]:
    contents: List[Dict[str, Any]] = []
    for msg in messages:
        role = "model" if msg.get("role") == "assistant" else "user"
        text = (msg.get("content") or "").strip()
        if text:
            contents.append({"role": role, "parts": [{"text": text}]})

    gen_config: Dict[str, Any] = {
        "temperature": temperature,
        "topP": top_p,
        "maxOutputTokens": max_tokens,
    }
    if json_mode:
        gen_config["responseMimeType"] = "application/json"

    payload: Dict[str, Any] = {
        "system_instruction": {"parts": [{"text": system_prompt}]},
        "contents": contents,
        "generationConfig": gen_config,
    }

    url = f"{target.base_url}/{target.model}:generateContent"
    max_attempts = 2 if allow_retry else 1

    for attempt in range(max_attempts):
        try:
            resp = await client.post(url, params={"key": target.api_key}, json=payload)
            if resp.status_code in (429, 500, 502, 503, 504):
                logger.warning(
                    "LLM %s busy (%s, attempt %d/%d)",
                    target.cache_key,
                    resp.status_code,
                    attempt + 1,
                    max_attempts,
                )
                if attempt + 1 < max_attempts:
                    await asyncio.sleep(0.5)
                    continue
                _mark_cooldown(target.cache_key, settings.LLM_COOLDOWN_BUSY_SEC)
                return None, True

            if resp.status_code in (401, 403):
                logger.warning(
                    "LLM %s auth failed (%s), cooling down provider for %ds: %s",
                    target.cache_key,
                    resp.status_code,
                    settings.LLM_COOLDOWN_DEAD_SEC,
                    resp.text[:200],
                )
                _mark_cooldown(target.cache_key, settings.LLM_COOLDOWN_DEAD_SEC)
                return None, True

            if resp.status_code == 404:
                logger.warning(
                    "LLM %s unavailable (404), cooling down model for %ds: %s",
                    target.cache_key,
                    settings.LLM_COOLDOWN_DEAD_SEC,
                    resp.text[:200],
                )
                _mark_cooldown(target.cache_key, settings.LLM_COOLDOWN_DEAD_SEC)
                return None, False

            if resp.status_code >= 400:
                logger.warning("LLM %s returned %s: %s", target.cache_key, resp.status_code, resp.text[:250])
                return None, False

            data = resp.json()
            candidates = data.get("candidates") or []
            if candidates:
                finish_reason = candidates[0].get("finishReason")
                parts = candidates[0].get("content", {}).get("parts") or []
                # Skip internal reasoning/thought parts from Gemini thinking models
                raw_text = "".join(
                    p.get("text", "") for p in parts if isinstance(p, dict) and not p.get("thought")
                ).strip()
                if finish_reason == "MAX_TOKENS":
                    logger.warning(
                        "LLM %s hit MAX_TOKENS (output truncated, len=%d)",
                        target.cache_key,
                        len(raw_text),
                    )
                if raw_text:
                    return raw_text, False
            logger.warning("LLM %s returned empty content", target.cache_key)
            return None, False
        except (httpx.TimeoutException, httpx.HTTPError) as exc:
            logger.warning("LLM %s failed (%s), switching to next provider", target.cache_key, type(exc).__name__)
            _mark_cooldown(target.cache_key, settings.LLM_COOLDOWN_BUSY_SEC)
            return None, True

    return None, False


async def _call_openai_compat(
    client: httpx.AsyncClient,
    target: CandidateTarget,
    system_prompt: str,
    messages: List[Dict[str, str]],
    temperature: float,
    top_p: float,
    max_tokens: int,
    json_mode: bool,
) -> tuple[Optional[str], bool]:
    chat_messages: List[Dict[str, str]] = [{"role": "system", "content": system_prompt}]
    for msg in messages:
        role = msg.get("role") if msg.get("role") in ("user", "assistant") else "user"
        text = (msg.get("content") or "").strip()
        if text:
            chat_messages.append({"role": role, "content": text})

    headers: Dict[str, str] = {"Content-Type": "application/json", **target.extra_headers}
    if target.api_key:
        headers["Authorization"] = f"Bearer {target.api_key}"

    effective_max_tokens = min(max_tokens, 2048) if target.provider == "groq" else max_tokens
    base_payload: Dict[str, Any] = {
        "model": target.model,
        "messages": chat_messages,
        "temperature": temperature,
        "top_p": top_p,
        "max_tokens": effective_max_tokens,
    }

    # Try with response_format=json_object first when json_mode is enabled;
    # if a provider rejects response_format with HTTP 400, retry once without it.
    attempts = [True, False] if json_mode else [False]

    for use_json_format in attempts:
        payload = dict(base_payload)
        if use_json_format:
            payload["response_format"] = {"type": "json_object"}
        try:
            resp = await client.post(target.base_url, headers=headers, json=payload)

            if resp.status_code == 400 and use_json_format:
                logger.info(
                    "LLM %s rejected json_object response_format (400), retrying plain text JSON",
                    target.cache_key,
                )
                continue

            if resp.status_code in (429, 500, 502, 503, 504):
                logger.warning("LLM %s busy (%s), cooling down", target.cache_key, resp.status_code)
                _mark_cooldown(target.cache_key, settings.LLM_COOLDOWN_BUSY_SEC)
                return None, True

            if resp.status_code in (401, 403):
                logger.warning(
                    "LLM %s auth failed (%s), cooling down provider for %ds: %s",
                    target.cache_key,
                    resp.status_code,
                    settings.LLM_COOLDOWN_DEAD_SEC,
                    resp.text[:200],
                )
                _mark_cooldown(target.cache_key, settings.LLM_COOLDOWN_DEAD_SEC)
                return None, True

            if resp.status_code == 404:
                logger.warning(
                    "LLM %s unavailable (404), cooling down model for %ds: %s",
                    target.cache_key,
                    settings.LLM_COOLDOWN_DEAD_SEC,
                    resp.text[:200],
                )
                _mark_cooldown(target.cache_key, settings.LLM_COOLDOWN_DEAD_SEC)
                return None, False

            if resp.status_code >= 400:
                logger.warning("LLM %s returned %s: %s", target.cache_key, resp.status_code, resp.text[:250])
                return None, False

            data = resp.json()
            choices = data.get("choices") or []
            if choices:
                content = (choices[0].get("message") or {}).get("content") or ""
                if isinstance(content, list):
                    content = "".join(
                        part.get("text", "") for part in content if isinstance(part, dict)
                    )
                raw_text = _THINK_BLOCK_RE.sub("", str(content)).strip()
                # If a reasoning model got cut off inside an unclosed <think> tag, treat as invalid
                if raw_text.lower().startswith("<think>"):
                    logger.warning("LLM %s returned truncated <think> block, skipping", target.cache_key)
                    return None, False
                if raw_text:
                    return raw_text, False
            logger.warning("LLM %s returned empty choices", target.cache_key)
            return None, False
        except (httpx.TimeoutException, httpx.HTTPError) as exc:
            logger.warning("LLM %s failed (%s), switching to next provider", target.cache_key, type(exc).__name__)
            _mark_cooldown(target.cache_key, settings.LLM_COOLDOWN_BUSY_SEC)
            return None, True

    return None, False


async def generate_with_fallback(
    system_prompt: str,
    messages: List[Dict[str, str]],
    temperature: float = 0.65,
    top_p: float = 0.9,
    max_tokens: int = 1500,
    json_mode: bool = True,
    prefer_premium_gemini: bool = False,
    exclude_providers: Optional[set[str]] = None,
) -> Optional[LLMCallResult]:
    """
    Call the configured LLM provider chain in priority order with provider-level fail-fast
    and in-memory circuit-breaker cooldowns.
    """
    candidates = build_candidate_chain(
        prefer_premium_gemini=prefer_premium_gemini,
        exclude_providers=exclude_providers,
    )
    if not candidates:
        return None

    active = [
        c
        for c in candidates
        if not _is_in_cooldown(c.cache_key) and not _is_provider_in_cooldown(c.provider)
    ]
    if active:
        execution_list = active
    else:
        # All candidates are in cooldown: retry starting from the one closest to expiry
        execution_list = sorted(
            candidates,
            key=lambda c: max(
                _cooldown_until.get(c.cache_key, 0.0),
                _provider_cooldown_until.get(c.provider, 0.0),
            ),
        )

    timeout = httpx.Timeout(
        settings.LLM_REQUEST_TIMEOUT_SEC,
        connect=settings.LLM_CONNECT_TIMEOUT_SEC,
    )

    # Only spend an extra retry on Gemini when there are no other healthy fallbacks
    allow_gemini_retry = len(execution_list) == 1
    has_multiple_providers = len({c.provider for c in execution_list}) > 1
    skipped_providers: set[str] = set()

    async with httpx.AsyncClient(timeout=timeout) as client:
        for target in execution_list:
            if target.provider in skipped_providers:
                continue

            if target.provider == "gemini":
                raw_text, provider_busy = await _call_gemini(
                    client=client,
                    target=target,
                    system_prompt=system_prompt,
                    messages=messages,
                    temperature=temperature,
                    top_p=top_p,
                    max_tokens=max_tokens,
                    json_mode=json_mode,
                    allow_retry=allow_gemini_retry,
                )
            else:
                raw_text, provider_busy = await _call_openai_compat(
                    client=client,
                    target=target,
                    system_prompt=system_prompt,
                    messages=messages,
                    temperature=temperature,
                    top_p=top_p,
                    max_tokens=max_tokens,
                    json_mode=json_mode,
                )

            if raw_text:
                logger.info("LLM request succeeded with %s", target.cache_key)
                return LLMCallResult(text=raw_text, provider=target.provider, model=target.model)

            # Only fail-fast the whole provider for Gemini (shared backend overload).
            # Groq and OpenRouter enforce rate limits per-model, so other models on them can still succeed.
            if provider_busy and has_multiple_providers and target.provider not in ("openrouter", "groq"):
                logger.info(
                    "Provider '%s' busy/unavailable, failing fast to next provider",
                    target.provider,
                )
                skipped_providers.add(target.provider)
                _mark_provider_cooldown(target.provider, settings.LLM_COOLDOWN_BUSY_SEC)

    return None
