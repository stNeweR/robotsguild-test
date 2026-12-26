import asyncio
import json
import logging
import random

import httpx

from app.config import settings
from app.services.llm.dto import SummaryResult, TaskResult
from app.services.llm.errors import (
    ERR_AUTH,
    ERR_NETWORK,
    ERR_PARSE,
    ERR_RATE_LIMIT,
    ERR_TIMEOUT,
    ERR_UPSTREAM,
    LLMError,
)
from app.services.llm.schemas import (
    LLM_TIMEOUT,
    MAX_ATTEMPTS,
    RETRY_BASE_DELAY,
    RETRY_MAX_DELAY,
    SUMMARY_JSON_SCHEMA,
    SYSTEM_PROMPT,
)

logger = logging.getLogger(__name__)


def _map_http_error(status: int) -> LLMError:
    if status in (401, 403):
        return LLMError(ERR_AUTH)
    if status == 429:
        return LLMError(ERR_RATE_LIMIT)
    return LLMError(ERR_UPSTREAM)


async def summarize_meeting(text: str) -> SummaryResult:
    """Отправить текст встречи в OpenRouter и вернуть резюме.

    Транзиентные сбои (429, 5xx, сеть, таймаут) повторяются
    с экспоненциальной задержкой, всего до MAX_ATTEMPTS попыток.
    """
    if not settings.openrouter_api_key:
        raise LLMError(ERR_AUTH)

    last_error: LLMError | None = None
    for attempt in range(MAX_ATTEMPTS):
        try:
            return await _request_once(text)
        except LLMError as exc:
            last_error = exc
            if not _is_retryable(exc) or attempt == MAX_ATTEMPTS - 1:
                raise
            delay = min(RETRY_BASE_DELAY * (2**attempt), RETRY_MAX_DELAY)
            delay += random.uniform(0, 0.5)
            logger.info(
                "OpenRouter attempt %d/%d failed (%s), retrying in %.1fs",
                attempt + 1,
                MAX_ATTEMPTS,
                exc.user_message,
                delay,
            )
            await asyncio.sleep(delay)
    assert last_error is not None
    raise last_error


def _is_retryable(exc: LLMError) -> bool:
    return exc.user_message in (ERR_RATE_LIMIT, ERR_UPSTREAM, ERR_TIMEOUT, ERR_NETWORK)


async def _request_once(text: str) -> SummaryResult:
    payload = {
        "model": settings.openrouter_model,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": text},
        ],
        "response_format": {
            "type": "json_schema",
            "json_schema": SUMMARY_JSON_SCHEMA,
        },
    }
    headers = {
        "Authorization": f"Bearer {settings.openrouter_api_key}",
        "Content-Type": "application/json",
        "X-Title": settings.app_name,
    }

    async with httpx.AsyncClient(timeout=LLM_TIMEOUT) as client:
        try:
            response = await client.post(
                f"{settings.openrouter_base_url}/chat/completions",
                json=payload,
                headers=headers,
            )
        except httpx.TimeoutException:
            raise LLMError(ERR_TIMEOUT) from None
        except httpx.HTTPError:
            raise LLMError(ERR_NETWORK) from None

    if response.status_code != 200:
        raise _map_http_error(response.status_code)

    return _parse_response(response.text)


def _parse_response(body: str) -> SummaryResult:
    try:
        data = json.loads(body)
        content = data["choices"][0]["message"]["content"]
        if isinstance(content, list):  # некоторые модели возвращают список блоков
            content = "".join(part.get("text", "") for part in content)
        raw = json.loads(content)
        return SummaryResult(
            summary=str(raw["summary"]).strip(),
            tasks=[
                TaskResult(
                    title=str(task["title"]).strip(),
                    responsible=task.get("responsible"),
                    customer=task.get("customer"),
                    deadline=task.get("deadline"),
                )
                for task in raw.get("tasks", [])
            ],
        )
    except (KeyError, IndexError, TypeError, ValueError, json.JSONDecodeError):
        raise LLMError(ERR_PARSE) from None
