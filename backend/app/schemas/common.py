from datetime import datetime
from typing import Generic, TypeVar

from pydantic import BaseModel, ConfigDict


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


T = TypeVar("T")


class PaginatedResponse(ORMModel, Generic[T]):
    items: list[T]
    total: int


class MessageResponse(ORMModel):
    message: str
    timestamp: datetime
