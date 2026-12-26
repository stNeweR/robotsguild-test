from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_session
from app.models import MeetingSummary
from app.ratelimit import limiter
from app.schemas import MeetingSummaryResult, SummarizeRequest
from app.services.llm import LLMError
from app.usecases.summarize import create_summary

router = APIRouter(tags=["summarize"])

ERR_EMPTY_TEXT = "Введите текст встречи"


@router.post("/api/summarize", response_model=MeetingSummaryResult)
@limiter.limit(settings.rate_limit)
async def summarize(
    request: Request,
    body: SummarizeRequest,
    session: AsyncSession = Depends(get_session),
) -> MeetingSummary:
    text = body.text.strip()
    if not text:
        raise HTTPException(status_code=422, detail=ERR_EMPTY_TEXT)

    try:
        return await create_summary(text, session)
    except LLMError as exc:
        raise HTTPException(status_code=502, detail=exc.user_message) from exc
