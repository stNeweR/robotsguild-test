import json

import httpx
import pytest

from app.config import settings
from app.services.llm import LLMError, SummaryResult
from app.services.llm.client import summarize_meeting
from app.services.llm.errors import ERR_AUTH, ERR_NETWORK
from app.services.llm.schemas import MAX_ATTEMPTS

VALID_LLM_BODY = json.dumps(
    {
        "choices": [
            {
                "message": {
                    "content": json.dumps(
                        {
                            "summary": "Итоги встречи",
                            "tasks": [
                                {
                                    "title": "Подготовить отчёт",
                                    "responsible": "Аня",
                                    "customer": None,
                                    "deadline": "пятница",
                                }
                            ],
                        }
                    )
                }
            }
        ]
    }
)


class FakeResponse:
    def __init__(self, status_code: int, text: str):
        self.status_code = status_code
        self.text = text


def make_fake_client(monkeypatch: pytest.MonkeyPatch, behavior) -> dict:
    """Подменяет httpx.AsyncClient: behavior(n) -> FakeResponse | Exception."""
    calls = {"count": 0}

    class FakeAsyncClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        async def post(self, url, json, headers):
            calls["count"] += 1
            outcome = behavior(calls["count"])
            if isinstance(outcome, Exception):
                raise outcome
            return outcome

    monkeypatch.setattr(
        "app.services.llm.client.httpx.AsyncClient", FakeAsyncClient
    )
    return calls


@pytest.fixture(autouse=True)
def api_key(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(settings, "openrouter_api_key", "test-key")


@pytest.mark.parametrize("retryable", [httpx.ConnectError("boom"), "timeout"])
async def test_retry_succeeds_after_transient_failures(
    monkeypatch: pytest.MonkeyPatch, retryable
) -> None:
    def behavior(n: int):
        if n < MAX_ATTEMPTS:
            if retryable == "timeout":
                return httpx.ReadTimeout("slow")
            return retryable
        return FakeResponse(200, VALID_LLM_BODY)

    calls = make_fake_client(monkeypatch, behavior)

    result = await summarize_meeting("текст")

    assert isinstance(result, SummaryResult)
    assert result.summary == "Итоги встречи"
    assert result.tasks[0].responsible == "Аня"
    assert calls["count"] == MAX_ATTEMPTS


async def test_gives_up_after_max_attempts(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = make_fake_client(monkeypatch, lambda n: httpx.ConnectError("boom"))

    with pytest.raises(LLMError) as exc_info:
        await summarize_meeting("текст")

    assert exc_info.value.user_message == ERR_NETWORK
    assert calls["count"] == MAX_ATTEMPTS


async def test_no_retry_on_auth_error(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = make_fake_client(monkeypatch, lambda n: FakeResponse(401, "{}"))

    with pytest.raises(LLMError) as exc_info:
        await summarize_meeting("текст")

    assert exc_info.value.user_message == ERR_AUTH
    assert calls["count"] == 1
