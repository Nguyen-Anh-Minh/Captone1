"""Publishing to the event exchange from anywhere in the service (consumers and HTTP routes).

The consumer runner owns the RabbitMQ connection and registers its publisher here once connected;
before that (or while reconnecting) `publish` raises `BusUnavailable` and callers degrade.
"""
from __future__ import annotations

from typing import Any, Awaitable, Callable

Publisher = Callable[[str, dict[str, Any]], Awaitable[None]]

_publisher: Publisher | None = None


class BusUnavailable(RuntimeError):
    """RabbitMQ is not connected yet."""


def set_publisher(publisher: Publisher | None) -> None:
    global _publisher
    _publisher = publisher


async def publish(routing_key: str, payload: dict[str, Any]) -> None:
    if _publisher is None:
        raise BusUnavailable("event bus not connected")
    await _publisher(routing_key, payload)
