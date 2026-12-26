import base64
import uuid
from datetime import datetime

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import MeetingSummary

HistoryCursor = tuple[datetime, uuid.UUID]


def encode_cursor(record: MeetingSummary) -> str:
    raw = f"{record.created_at.isoformat()}|{record.id}"
    return base64.urlsafe_b64encode(raw.encode()).decode()


def decode_cursor(cursor: str) -> HistoryCursor:
    raw = base64.urlsafe_b64decode(cursor.encode()).decode()
    created_at_raw, id_raw = raw.split("|", 1)
    return datetime.fromisoformat(created_at_raw), uuid.UUID(id_raw)


class MeetingSummaryRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def add(self, record: MeetingSummary) -> MeetingSummary:
        self.session.add(record)
        await self.session.commit()
        await self.session.refresh(record)
        return record

    async def list_latest(
        self, limit: int, cursor: HistoryCursor | None = None
    ) -> tuple[list[MeetingSummary], str | None]:
        statement = select(MeetingSummary).order_by(
            MeetingSummary.created_at.desc(), MeetingSummary.id.desc()
        )
        if cursor is not None:
            created_at, record_id = cursor
            statement = statement.where(
                (MeetingSummary.created_at < created_at)
                | (
                    (MeetingSummary.created_at == created_at)
                    & (MeetingSummary.id < record_id)
                )
            )
        statement = statement.limit(limit + 1)
        result = await self.session.execute(statement)
        records = list(result.scalars().all())

        next_cursor = None
        if len(records) > limit:
            records = records[:limit]
            next_cursor = encode_cursor(records[-1])
        return records, next_cursor

    async def get(self, record_id: uuid.UUID) -> MeetingSummary | None:
        return await self.session.get(MeetingSummary, record_id)

    async def delete(self, record_id: uuid.UUID) -> bool:
        result = await self.session.execute(
            delete(MeetingSummary).where(MeetingSummary.id == record_id)
        )
        await self.session.commit()
        return result.rowcount > 0
