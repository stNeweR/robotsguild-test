from sqlalchemy.ext.asyncio import AsyncSession

from app.llm import summarize_meeting
from app.models import MeetingSummary
from app.repositories.meeting_summary import MeetingSummaryRepository


async def create_summary(text: str, session: AsyncSession) -> MeetingSummary:
    result = await summarize_meeting(text)
    record = MeetingSummary(
        transcript=text,
        summary=result["summary"],
        tasks=result["tasks"],
    )
    return await MeetingSummaryRepository(session).add(record)
