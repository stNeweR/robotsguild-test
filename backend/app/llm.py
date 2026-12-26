import json
import logging

import httpx

from app.config import settings

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """Ты — ассистент, который анализирует расшифровку встречи.

По тексту встречи составь:
1. "summary" — краткое резюме встречи (2–5 предложений): о чём договорились, какие решения приняли.
2. "tasks" — список задач, которые обсуждали на встрече.

Строгие правила:
- Задача — это ТОЛЬКО конкретное действие, которое кто-то должен выполнить: сделать, исправить, подготовить, отправить, посмотреть. Если на встрече таких поручений не было — верни пустой массив "tasks".
- НИКОГДА не включай в "tasks": договорённости и правила работы («давайте договоримся», «введём правило», «с этого спринта»), решения о процессе, эксперименты, планы попробовать, обещания «займусь, если будет время», обсуждения без поручения. Такое попадает только в "summary", не в задачи.
- Проверь каждый пункт перед добавлением: прямо ли сказано, ЧТО сделать и КТО это делает? Если хоть одного нет — это не задача, не включай.
- "responsible" — ответственный ТОЛЬКО если его прямо назвали в связке с задачей (имя или роль). Иначе null. Не назначай ответственных сам.
- "customer" — кто поставил или поручил задачу (заказчик) ТОЛЬКО если это прямо звучало на встрече. Иначе null. Не считай заказчиком руководителя встречи или команду.
- "deadline" — срок исполнения ТОЛЬКО если его прямо назвали в связке с конкретной задачей (дата, день недели, «до конца недели» и т.п.). Иначе null. Не приписывай задаче периоды экспериментов, даты следующих встреч или общие сроки проекта.
- НЕ выдумывай ответственных, заказчиков и сроки. Лучше верни null, чем предположи.
- Пиши summary и задачи своими словами, коротко и ясно.
- Пиши summary, названия задач, ответственных и сроки СТРОГО на том языке, на котором написана расшифровка встречи."""

SUMMARY_JSON_SCHEMA = {
    "name": "meeting_summary",
    "strict": True,
    "schema": {
        "type": "object",
        "properties": {
            "summary": {"type": "string"},
            "tasks": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "title": {"type": "string"},
                        "responsible": {"type": ["string", "null"]},
                        "customer": {"type": ["string", "null"]},
                        "deadline": {"type": ["string", "null"]},
                    },
                    "required": ["title", "responsible", "customer", "deadline"],
                    "additionalProperties": False,
                },
            },
        },
        "required": ["summary", "tasks"],
        "additionalProperties": False,
    },
}

LLM_TIMEOUT = 60.0

ERR_AUTH = "Не удалось авторизоваться в OpenRouter. Проверьте OPENROUTER_API_KEY."
ERR_RATE_LIMIT = "Сервис модели перегружен (лимит запросов). Попробуйте повторить через минуту."
ERR_UPSTREAM = "Модель временно недоступна. Попробуйте повторить запрос."
ERR_TIMEOUT = "Модель не ответила вовремя. Попробуйте повторить запрос."
ERR_NETWORK = "Не удалось связаться с сервисом модели. Проверьте подключение и повторите."
ERR_PARSE = "Модель вернула некорректный ответ. Попробуйте повторить запрос."


class LLMError(Exception):
    """Ошибка обращения к LLM с понятным пользователю сообщением."""

    def __init__(self, user_message: str):
        super().__init__(user_message)
        self.user_message = user_message


def _mask_token(token: str) -> str:
    if len(token) <= 12:
        return "***"
    return f"{token[:8]}...{token[-4:]}"


def _map_http_error(status: int, body: str) -> LLMError:
    if status in (401, 403):
        return LLMError(ERR_AUTH)
    if status == 429:
        return LLMError(ERR_RATE_LIMIT)
    return LLMError(ERR_UPSTREAM)


async def summarize_meeting(text: str) -> dict:
    """Отправить текст встречи в OpenRouter и вернуть {summary, tasks}."""
    if not settings.openrouter_api_key:
        raise LLMError(ERR_AUTH)

    logger.info(
        "OpenRouter request: model=%s, token=%s, base_url=%s",
        settings.openrouter_model,
        _mask_token(settings.openrouter_api_key),
        settings.openrouter_base_url,
    )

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
        raise _map_http_error(response.status_code, response.text)

    try:
        data = response.json()
        content = data["choices"][0]["message"]["content"]
        if isinstance(content, list):  # некоторые модели возвращают список блоков
            content = "".join(part.get("text", "") for part in content)
        result = json.loads(content)
        result["summary"] = str(result["summary"]).strip()
        result["tasks"] = [
            {
                "title": str(t["title"]).strip(),
                "responsible": t.get("responsible"),
                "customer": t.get("customer"),
                "deadline": t.get("deadline"),
            }
            for t in result.get("tasks", [])
        ]
        return result
    except (KeyError, IndexError, TypeError, ValueError, json.JSONDecodeError):
        raise LLMError(ERR_PARSE) from None
