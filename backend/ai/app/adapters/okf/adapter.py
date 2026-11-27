"""
OKF Adapter (Design §2.4.2, §3.4): the ONLY component that talks to OKF.
Responsibilities: input mapping, timeout, one bounded retry, output validation, version logging.
It never computes a score of its own.
"""
from __future__ import annotations

import asyncio
import importlib
import logging
from typing import Any, Awaitable, Callable

from pydantic import ValidationError

from ...config import settings
from .contract import OkfCandidate, OkfInput, OkfJob, OkfOutput, OkfRelation, OkfSkill

log = logging.getLogger("okf")


class OkfUnavailable(Exception):
    """OKF timed out, is unreachable, or returned an invalid result."""


class OkfAdapter:
    def __init__(self, mode: str | None = None, call: Callable[[dict], Awaitable[dict]] | None = None):
        self.mode = mode or settings.okf_mode
        self.version = "unknown"  # set by _resolve_call; part of the match cache key (ADR-06)
        self._call = call or self._resolve_call()

    # ---------- input mapping ----------
    @staticmethod
    def build_input(cv: dict[str, Any], job: dict[str, Any], relations: list[dict[str, Any]] | None = None) -> OkfInput:
        """cv/job are platform records loaded by MatchingService (normalized skills, masked text)."""
        return OkfInput(
            relations=[OkfRelation.model_validate(r) for r in relations or []],
            candidate=OkfCandidate(
                skills=[OkfSkill(name=s["name"], proficiency=s.get("proficiency"), level_source=s.get("level_source"),
                                 sector=s.get("sector"), alias=bool(s.get("alias")))
                        for s in cv["skills"]],
                experience_months=cv.get("experience_months") or 0,
                experience_state=cv.get("experience_state") or "UNKNOWN",
                experience_entries=cv.get("experience_entries") or [],
                cv_readable=cv.get("cv_readable", True),
                education=cv.get("education") or [],
                education_text=cv.get("education_text") or "",
                certification_text=cv.get("certification_text") or "",
                text=cv.get("text") or "",
            ),
            job=OkfJob(
                skills=[OkfSkill(name=s["name"], requirement=s["requirement"], min_level=s.get("min_level"),
                                 sector=s.get("sector"))
                        for s in job["skills"]],
                experience_months=job.get("experience_months") or 0,
                field=job.get("field") or "",
                sector=job.get("sector") or "",
                title=job.get("title") or "",
                text=job.get("text") or "",
                qualifications=job.get("qualifications"),
            ),
        )

    # ---------- call + validation ----------
    async def match(self, data: OkfInput) -> OkfOutput:
        payload = data.model_dump(by_alias=True)
        last: Exception | None = None
        for attempt in range(2):  # one bounded retry
            try:
                raw = await asyncio.wait_for(self._call(payload), timeout=settings.okf_timeout)
                return OkfOutput.model_validate(raw)
            except ValidationError as e:
                raise OkfUnavailable(f"OKF returned invalid output: {e.errors()[:2]}") from e
            except Exception as e:  # timeout / network / OKF internal error
                last = e
                log.warning("OKF call failed (attempt %s): %s", attempt + 1, e)
        raise OkfUnavailable(str(last))

    @staticmethod
    def display_score(out: OkfOutput) -> int | None:
        """0-100 for the UI, only when the OKF scale is known [TO BE CONFIRMED]."""
        if not out.scale_max:
            return None
        return max(0, min(100, round(out.score / out.scale_max * 100)))

    # ---------- transport ----------
    def _resolve_call(self) -> Callable[[dict], Awaitable[dict]]:
        if self.mode == "http":
            if not settings.okf_url:
                raise RuntimeError("OKF_MODE=http requires OKF_URL")
            import httpx

            async def call_http(payload: dict) -> dict:
                async with httpx.AsyncClient(timeout=settings.okf_timeout) as client:
                    r = await client.post(settings.okf_url, json=payload)
                    r.raise_for_status()
                    return r.json()
            self.version = "http"
            return call_http

        if self.mode == "python":
            module_name, _, fn_name = settings.okf_python_entry.partition(":")
            module = importlib.import_module(module_name)
            fn = getattr(module, fn_name)
            self.version = str(getattr(module, "VERSION", module_name))

            async def call_py(payload: dict) -> dict:
                result = fn(payload)
                return await result if asyncio.iscoroutine(result) else result
            return call_py

        from .stub import okf_stub
        self.version = "STUB-NOT-OKF"
        log.warning("OKF_MODE=stub: using the development stub, NOT the real OKF module")
        return okf_stub
