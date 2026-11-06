from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    # Assistant replies can be longer than a user's 1000-character prompt.
    # History contains both roles, so accept the same upper bound as the reply.
    content: str = Field(min_length=1, max_length=6000)


class AssistantChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
    conversationId: str
    userId: str
    history: list[ChatTurn] = Field(default_factory=list, max_length=20)


class AssistantChatAnswer(BaseModel):
    reply: str = Field(min_length=1, max_length=6000)
