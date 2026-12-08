"""RabbitMQ wiring: durable queues with dead-letter queues bound to the topic exchange (ADR-04).

Two channels (CV_PIPELINE_PLAN P2): fast work (CV parsing, cache invalidation) and LLM work (highlights,
question banks, learning plans) with its own, smaller prefetch, so a slow or overloaded model never holds up
parsing. A failing message is retried after 30 s, 2 min and 10 min when the failure is transient (P4), then
dead-lettered; a handler's `on_give_up` runs before that so the requester learns the job failed.
"""
from __future__ import annotations

import asyncio
import json
import logging
import time

import aio_pika

from ..adapters import bus
from ..config import settings
from .handlers import SUBSCRIPTIONS, Subscription
from .retry import RETRY_DELAYS_MS, RETRY_HEADER, next_attempt, retry_queue
from ..core.logging import request_id, use_request_id

log = logging.getLogger("consumer")
EXCHANGE = "sscip.events"
FAST_PREFETCH = 4


# Consumer liveness, read by GET /health. A plain (non-robust) connection is used on purpose: when RabbitMQ is
# restarted or re-created, the close callbacks below end the session and the loop builds every channel, queue and
# consumer again. connect_robust kept the old consumers detached after a broker re-create (06/12: 7 CVs waited in
# ai.cv-uploaded while /health still said ok).
STATE: dict = {"connected": False, "since": None, "reconnects": 0, "lastError": None}


async def run_consumers() -> None:
    while True:
        conn = None
        try:
            conn = await aio_pika.connect(settings.rabbitmq_url, timeout=15)
            lost = asyncio.Event()

            def _on_close(*_args) -> None:
                lost.set()

            conn.close_callbacks.add(_on_close)
            publish_channel = await conn.channel()
            publish_channel.close_callbacks.add(_on_close)
            ex = await publish_channel.declare_exchange(EXCHANGE, aio_pika.ExchangeType.TOPIC, durable=True)

            async def publish(routing_key: str, payload: dict) -> None:
                payload = {"traceId": request_id.get(), **payload} if request_id.get() != "-" else payload
                await ex.publish(aio_pika.Message(json.dumps(payload).encode(), delivery_mode=aio_pika.DeliveryMode.PERSISTENT),
                                 routing_key=routing_key)

            bus.set_publisher(publish)
            channels: dict[str, aio_pika.abc.AbstractChannel] = {}
            for group, prefetch in (("fast", FAST_PREFETCH), ("llm", settings.llm_background_concurrency)):
                channels[group] = await conn.channel()
                channels[group].close_callbacks.add(_on_close)
                await channels[group].set_qos(prefetch_count=prefetch)
            for sub in SUBSCRIPTIONS:
                await _consume(channels[sub.group], sub, publish)
            log.info("AI consumers started (LLM concurrency %s)", settings.llm_background_concurrency)
            STATE.update(connected=True, since=time.time(), lastError=None)
            await lost.wait()
            raise ConnectionError("RabbitMQ connection or channel closed")
        except asyncio.CancelledError:
            bus.set_publisher(None)
            STATE["connected"] = False
            if conn is not None and not conn.is_closed:
                await conn.close()
            raise
        except Exception as e:
            bus.set_publisher(None)
            if STATE["connected"]:
                STATE["reconnects"] += 1
            STATE.update(connected=False, lastError=f"{type(e).__name__}: {str(e)[:120]}")
            if conn is not None and not conn.is_closed:
                try:
                    await conn.close()
                except Exception:  # already broken
                    pass
            log.warning("RabbitMQ not ready (%s); reconnecting in 5s", e)
            await asyncio.sleep(5)


async def _consume(ch: aio_pika.abc.AbstractChannel, sub: Subscription, publish) -> None:
    name = sub.queue
    await ch.declare_queue(f"{name}.dlq", durable=True)
    for attempt, delay in enumerate(RETRY_DELAYS_MS, start=1):
        await ch.declare_queue(retry_queue(name, attempt), durable=True, arguments={
            "x-message-ttl": delay, "x-dead-letter-exchange": "", "x-dead-letter-routing-key": name})
    q = await ch.declare_queue(name, durable=True, arguments={
        "x-dead-letter-exchange": "", "x-dead-letter-routing-key": f"{name}.dlq"})
    await q.bind(EXCHANGE, sub.routing_key)

    async def on_message(msg: aio_pika.abc.AbstractIncomingMessage) -> None:
        async with msg.process(requeue=False):  # an exception here -> reject -> DLQ
            event = json.loads(msg.body)
            use_request_id(event.get("traceId"))
            try:
                await sub.handler(event, publish)
            except Exception as exc:
                retries = int((msg.headers or {}).get(RETRY_HEADER, 0) or 0)
                attempt = next_attempt(retries, exc)
                if attempt is not None:
                    log.warning("%s failed (%s); retry %s in %ss", name, type(exc).__name__, attempt,
                                RETRY_DELAYS_MS[attempt - 1] // 1000)
                    await ch.default_exchange.publish(
                        aio_pika.Message(msg.body, headers={RETRY_HEADER: attempt},
                                         delivery_mode=aio_pika.DeliveryMode.PERSISTENT),
                        routing_key=retry_queue(name, attempt))
                    return
                log.error("%s gave up after %s retries: %s: %s", name, retries, type(exc).__name__, str(exc)[:200])
                if sub.on_give_up is not None:
                    try:
                        await sub.on_give_up(event, exc, publish)
                    except Exception:
                        log.exception("%s give-up hook failed", name)
                raise

    await q.consume(on_message)
