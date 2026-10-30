"""RabbitMQ wiring: durable queues with dead-letter queues bound to the topic exchange (ADR-04)."""
from __future__ import annotations

import asyncio
import json
import logging

import aio_pika

from ..config import settings
from .handlers import HANDLERS

log = logging.getLogger("consumer")
EXCHANGE = "sscip.events"


async def run_consumers() -> None:
    while True:
        try:
            conn = await aio_pika.connect_robust(settings.rabbitmq_url)
            ch = await conn.channel()
            await ch.set_qos(prefetch_count=4)
            ex = await ch.declare_exchange(EXCHANGE, aio_pika.ExchangeType.TOPIC, durable=True)

            async def publish(routing_key: str, payload: dict) -> None:
                await ex.publish(aio_pika.Message(json.dumps(payload).encode(), delivery_mode=aio_pika.DeliveryMode.PERSISTENT),
                                 routing_key=routing_key)

            for (queue_name, key), handler in HANDLERS.items():
                await ch.declare_queue(f"{queue_name}.dlq", durable=True)
                q = await ch.declare_queue(queue_name, durable=True, arguments={
                    "x-dead-letter-exchange": "", "x-dead-letter-routing-key": f"{queue_name}.dlq"})
                await q.bind(ex, key)

                async def on_message(msg: aio_pika.abc.AbstractIncomingMessage, handler=handler) -> None:
                    async with msg.process(requeue=False):  # exception -> reject -> DLQ
                        await handler(json.loads(msg.body), publish)

                await q.consume(on_message)
            log.info("AI consumers started")
            await asyncio.Future()  # run forever
        except asyncio.CancelledError:
            raise
        except Exception as e:
            log.warning("RabbitMQ not ready (%s); retrying in 5s", e)
            await asyncio.sleep(5)
