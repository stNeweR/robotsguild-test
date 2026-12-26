import uuid
from collections.abc import AsyncIterator

import pytest
from httpx import ASGITransport, AsyncClient

from app.database import Base, engine, get_session
from app.main import app
from app.services.llm import SummaryResult, TaskResult


@pytest.fixture(autouse=True)
async def setup_database() -> AsyncIterator[None]:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


@pytest.fixture
async def client() -> AsyncIterator[AsyncClient]:
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as ac:
        yield ac


@pytest.fixture
def sample_llm_result() -> dict:
    return {
        "summary": "Команда договорилась выпустить первую версию в пятницу.",
        "tasks": [
            {"title": "Подготовить макет", "responsible": "Аня", "customer": "Марина", "deadline": None},
            {"title": "Проверить форму", "responsible": "Борис", "customer": None, "deadline": None},
        ],
    }


async def test_health(client: AsyncClient) -> None:
    response = await client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


async def test_summarize_happy_path(
    client: AsyncClient, sample_llm_result: dict, monkeypatch: pytest.MonkeyPatch
) -> None:
    async def fake_summarize(text: str) -> SummaryResult:
        return SummaryResult(
            summary=sample_llm_result["summary"],
            tasks=[TaskResult(**task) for task in sample_llm_result["tasks"]],
        )

    monkeypatch.setattr("app.usecases.summarize.summarize_meeting", fake_summarize)

    response = await client.post(
        "/api/summarize", json={"text": "Договорились выпустить версию в пятницу."}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["summary"] == sample_llm_result["summary"]
    assert len(data["tasks"]) == 2
    assert data["tasks"][0]["responsible"] == "Аня"
    assert data["tasks"][0]["customer"] == "Марина"
    assert uuid.UUID(data["id"])


async def test_summarize_empty_text_rejected(client: AsyncClient) -> None:
    response = await client.post("/api/summarize", json={"text": ""})
    assert response.status_code == 422


async def test_summarize_whitespace_text_rejected(client: AsyncClient) -> None:
    response = await client.post("/api/summarize", json={"text": "   \n  "})
    assert response.status_code == 422


async def test_summarize_llm_error_returns_502(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.services.llm import LLMError

    async def failing_summarize(text: str) -> SummaryResult:
        raise LLMError("Модель временно недоступна. Попробуйте повторить запрос.")

    monkeypatch.setattr("app.usecases.summarize.summarize_meeting", failing_summarize)

    response = await client.post("/api/summarize", json={"text": "Текст встречи"})
    assert response.status_code == 502
    assert "недоступна" in response.json()["detail"]


async def test_history_pagination(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    async def fake_summarize(text: str) -> SummaryResult:
        return SummaryResult(summary=f"Резюме: {text}", tasks=[])

    monkeypatch.setattr("app.usecases.summarize.summarize_meeting", fake_summarize)

    for i in range(3):
        response = await client.post("/api/summarize", json={"text": f"Встреча {i}"})
        assert response.status_code == 200

    first_page = await client.get("/api/history", params={"limit": 2})
    assert first_page.status_code == 200
    items = first_page.json()
    assert len(items) == 2
    cursor = first_page.headers.get("X-Next-Cursor")
    assert cursor

    second_page = await client.get(
        "/api/history", params={"limit": 2, "cursor": cursor}
    )
    assert second_page.status_code == 200
    remaining = second_page.json()
    assert len(remaining) == 1
    assert "X-Next-Cursor" not in second_page.headers
    assert {item["id"] for item in items}.isdisjoint(
        {item["id"] for item in remaining}
    )

    bad_cursor = await client.get("/api/history", params={"cursor": "not-a-cursor"})
    assert bad_cursor.status_code == 400


async def test_history_flow(
    client: AsyncClient, sample_llm_result: dict, monkeypatch: pytest.MonkeyPatch
) -> None:
    async def fake_summarize(text: str) -> SummaryResult:
        return SummaryResult(
            summary=sample_llm_result["summary"],
            tasks=[TaskResult(**task) for task in sample_llm_result["tasks"]],
        )

    monkeypatch.setattr("app.usecases.summarize.summarize_meeting", fake_summarize)

    create_response = await client.post(
        "/api/summarize", json={"text": "Текст встречи про релиз"}
    )
    record_id = create_response.json()["id"]

    history_response = await client.get("/api/history")
    assert history_response.status_code == 200
    items = history_response.json()
    assert len(items) == 1
    assert items[0]["transcript_preview"].startswith("Текст встречи")

    detail_response = await client.get(f"/api/history/{record_id}")
    assert detail_response.status_code == 200
    assert detail_response.json()["summary"] == sample_llm_result["summary"]
    assert detail_response.json()["transcript"] == "Текст встречи про релиз"

    delete_response = await client.delete(f"/api/history/{record_id}")
    assert delete_response.status_code == 204

    history_after = await client.get("/api/history")
    assert history_after.json() == []

    missing = await client.get(f"/api/history/{record_id}")
    assert missing.status_code == 404
