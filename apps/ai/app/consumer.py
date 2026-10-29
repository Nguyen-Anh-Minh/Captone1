"""RabbitMQ consumers of the AI Service (Design §2.5). Idempotent: re-processing a message is safe."""
from __future__ import annotations

import asyncio
import json
import logging
import time

import aio_pika
import boto3

from .config import settings
from .cv_parser import CvParseError, ats_score, extract_text, parse_cv
from .db import dumps_json, execute, log_ai, skill_dictionary, transaction
from .matching import MatchingService

log = logging.getLogger("consumer")
EXCHANGE = "sscip.events"

_s3 = boto3.client("s3", endpoint_url=settings.s3_endpoint, aws_access_key_id=settings.s3_access_key,
                   aws_secret_access_key=settings.s3_secret_key)


async def handle_cv_uploaded(event: dict, publish) -> None:
    started = time.perf_counter()
    vid = event["cvVersionId"]
    claimed = await execute(
        "UPDATE cv_versions SET parse_status = 'PARSING' WHERE id = %s AND parse_status IN ('UPLOADED','FAILED')", vid)
    if not claimed:
        return  # already processed or in progress (idempotency)
    try:
        obj = await asyncio.to_thread(_s3.get_object, Bucket=settings.s3_bucket, Key=event["storageKey"])
        data = await asyncio.to_thread(obj["Body"].read)
        text = await asyncio.to_thread(extract_text, data, event["mimeType"])
        parsed, found = parse_cv(text, await skill_dictionary())
        async with transaction() as cur:
            await cur.execute("DELETE FROM cv_skills WHERE cv_version_id = %s", (vid,))
            if found:
                await cur.executemany(
                    "INSERT INTO cv_skills (cv_version_id, skill_id, evidence, confidence) VALUES (%s,%s,%s,%s)",
                    [(vid, sid, key[:300], 0.9) for sid, key in found.items()])
            await cur.execute(
                """UPDATE cv_versions SET parse_status = 'PARSED', parse_error = NULL, parsed_data = %s,
                          ats_score = %s, parsed_at = UTC_TIMESTAMP(3) WHERE id = %s""",
                (dumps_json(parsed), ats_score(parsed["sections"], text), vid))
        status = "PARSED"
    except CvParseError as e:
        await execute("UPDATE cv_versions SET parse_status = 'FAILED', parse_error = %s WHERE id = %s", str(e)[:500], vid)
        status = "FAILED"
    except Exception:
        log.exception("CV parsing failed for %s", vid)
        await execute("UPDATE cv_versions SET parse_status = 'FAILED', parse_error = 'Internal parsing error' WHERE id = %s", vid)
        status = "FAILED"
    await MatchingService.invalidate_cv(vid)
    await log_ai("CV_PARSE", status="SUCCESS" if status == "PARSED" else "FAILED",
                 latency_ms=int((time.perf_counter() - started) * 1000), ref_id=vid)
    await publish("cv.parsed", {"cvVersionId": vid, "status": status})


async def handle_job_changed(event: dict, publish) -> None:
    # Job skills come from the HR form (job_skills). Embedding + OpenSearch indexing: TODO (SYS-03, SYS-06).
    await MatchingService.invalidate_job(event["jobId"])


HANDLERS = {
    ("ai.cv-uploaded", "cv.uploaded"): handle_cv_uploaded,
    ("ai.job-published", "job.published"): handle_job_changed,
    ("ai.job-updated", "job.updated"): handle_job_changed,
}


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
