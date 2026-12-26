from sqlalchemy.ext.asyncio import AsyncSession

from app.models import MeetingSummary
from app.repositories.meeting_summary import MeetingSummaryRepository
from app.services.llm import summarize_meeting


async def create_summary(text: str, session: AsyncSession) -> MeetingSummary:
    result = await summarize_meeting(text)
    record = MeetingSummary(
        transcript=text,
        summary=result.summary,
        tasks=[task.model_dump() for task in result.tasks],
    )
    return await MeetingSummaryRepository(session).add(record)
