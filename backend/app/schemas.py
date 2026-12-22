"""요청·응답 모양."""

from datetime import datetime, timezone
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, StringConstraints, field_serializer
from pydantic.alias_generators import to_camel


def _one_line(value: str) -> str:
    return " ".join(value.split())


def _check_length(value: str) -> str:
    if not 1 <= len(value) <= 100:
        raise ValueError("1~100자")
    return value


Content = Annotated[str, AfterValidator(_one_line), AfterValidator(_check_length)]
Password = Annotated[str, StringConstraints(min_length=4, max_length=20)]


class ReviewWrite(BaseModel):
    content: Content
    password: Password


class ReviewDelete(BaseModel):
    password: Password


class ReviewOut(BaseModel):
    model_config = ConfigDict(from_attributes=True, alias_generator=to_camel, populate_by_name=True)

    id: int
    content: str
    created_at: datetime
    updated_at: datetime | None

    @field_serializer("created_at", "updated_at")
    def with_timezone(self, value: datetime | None) -> str | None:
        if value is None:
            return None
        return (value if value.tzinfo else value.replace(tzinfo=timezone.utc)).isoformat()


class ReviewPage(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    items: list[ReviewOut]
    next_cursor: int | None
