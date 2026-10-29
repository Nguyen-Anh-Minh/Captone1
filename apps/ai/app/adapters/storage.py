"""S3-compatible object storage (private bucket, ADR-08)."""
from __future__ import annotations

import asyncio

import boto3

from ..config import settings

_s3 = boto3.client("s3", endpoint_url=settings.s3_endpoint, aws_access_key_id=settings.s3_access_key,
                   aws_secret_access_key=settings.s3_secret_key)


async def read_object(key: str) -> bytes:
    obj = await asyncio.to_thread(_s3.get_object, Bucket=settings.s3_bucket, Key=key)
    return await asyncio.to_thread(obj["Body"].read)
