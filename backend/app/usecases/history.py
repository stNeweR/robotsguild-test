import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.exceptions import RecordNotFoundError
from app.models import MeetingSummary
from app.repositories.meeting_summary import HistoryCursor, MeetingSummaryRepository
from app.schemas import HistoryItem

PREVIEW_LENGTH = 120


def _truncate(value: str) -> str:
    return value if len(value) <= PREVIEW_LENGTH else value[:PREVIEW_LENGTH] + "…"


async def list_history(
    session: AsyncSession, limit: int, cursor: HistoryCursor | None
) -> tuple[list[HistoryItem], str | None]:
    records, next_cursor = await MeetingSummaryRepository(session).list_latest(limit, cursor)
    return (
        [
            HistoryItem(
                id=record.id,
                created_at=record.created_at,
                transcript_preview=_truncate(record.transcript),
                summary_preview=_truncate(record.summary),
            )
            for record in records
        ],
        next_cursor,
    )


async def get_record(session: AsyncSession, record_id: uuid.UUID) -> MeetingSummary:
    record = await MeetingSummaryRepository(session).get(record_id)
    if record is None:
        raise RecordNotFoundError
    return record


async def delete_record(session: AsyncSession, record_id: uuid.UUID) -> None:
    deleted = await MeetingSummaryRepository(session).delete(record_id)
    if not deleted:
        raise RecordNotFoundError
