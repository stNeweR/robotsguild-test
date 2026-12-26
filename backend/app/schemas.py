import uuid
from datetime import datetime

from pydantic import BaseModel, Field, field_validator


class SummarizeRequest(BaseModel):
    text: str = Field(min_length=1, description="Текст расшифровки встречи")

    @field_validator("text")
    @classmethod
    def text_must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Введите текст встречи")
        return value


class MeetingTask(BaseModel):
    title: str
    responsible: str | None = None
    customer: str | None = None
    deadline: str | None = None


class MeetingSummaryResult(BaseModel):
    id: uuid.UUID
    created_at: datetime
    summary: str
    tasks: list[MeetingTask]


class MeetingSummaryDetail(MeetingSummaryResult):
    transcript: str


class HistoryItem(BaseModel):
    id: uuid.UUID
    created_at: datetime
    transcript_preview: str
    summary_preview: str
