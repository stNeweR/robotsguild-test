from pydantic import BaseModel


class TaskResult(BaseModel):
    title: str
    responsible: str | None = None
    customer: str | None = None
    deadline: str | None = None


class SummaryResult(BaseModel):
    summary: str
    tasks: list[TaskResult]
