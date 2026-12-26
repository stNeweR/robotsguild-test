import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_session
from app.models import MeetingSummary
from app.repositories.meeting_summary import decode_cursor
from app.schemas import HistoryItem, MeetingSummaryDetail
from app.usecases.history import delete_record, get_record, list_history

router = APIRouter(tags=["history"])

ERR_BAD_CURSOR = "Некорректный курсор пагинации"


@router.get("/api/history", response_model=list[HistoryItem])
async def get_history(
    response: Response,
    limit: int = Query(default=20, ge=1, le=200),
    cursor: str | None = None,
    session: AsyncSession = Depends(get_session),
) -> list[HistoryItem]:
    try:
        decoded_cursor = decode_cursor(cursor) if cursor else None
    except (ValueError, UnicodeDecodeError):
        raise HTTPException(status_code=400, detail=ERR_BAD_CURSOR) from None
    items, next_cursor = await list_history(session, limit, decoded_cursor)
    if next_cursor:
        response.headers["X-Next-Cursor"] = next_cursor
    return items


@router.get("/api/history/{record_id}", response_model=MeetingSummaryDetail)
async def get_history_record(
    record_id: uuid.UUID,
    session: AsyncSession = Depends(get_session),
) -> MeetingSummary:
    return await get_record(session, record_id)


@router.delete("/api/history/{record_id}", status_code=204)
async def delete_history_record(
    record_id: uuid.UUID,
    session: AsyncSession = Depends(get_session),
) -> None:
    await delete_record(session, record_id)
