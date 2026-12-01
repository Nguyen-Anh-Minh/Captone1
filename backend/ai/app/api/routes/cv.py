from __future__ import annotations

import logging

from fastapi import APIRouter, Depends

from ...adapters import bus
from ...adapters.llm_gateway import may_send_cv_content
from ...core.pii import mask_sections
from ...repositories import cv_repository
from ...schemas.cv_highlights import HighlightsRequest
from ...adapters import cache
from ...services import cv_highlights
from ...services.cv_parser import other_skills
from ...services.skill_normalizer import skill_dictionary
from ..deps import internal_only

router = APIRouter(prefix="/internal/ai", dependencies=[Depends(internal_only)])
log = logging.getLogger("cv")


@router.get("/cv-versions/{version_id}/extracted-skills")
async def extracted_skills(version_id: str):
    state = await cv_repository.parse_state(version_id)
    if state is None:
        return {"versionId": version_id, "status": "NOT_FOUND", "skills": []}
    status, _ = state
    skills = await cv_repository.extracted_skills(version_id) if status == "PARSED" else []
    return {"versionId": version_id, "status": status, "skills": skills}


@router.get("/cv-versions/{version_id}/profile-data")
async def profile_data(version_id: str):
    state = await cv_repository.parse_state(version_id)
    if state is None:
        return {"versionId": version_id, "status": "NOT_FOUND", "sections": {}}
    status, parsed = state
    sections = parsed.get("sections", {}) if status == "PARSED" else {}
    return {"versionId": version_id, "status": status, "sections": sections}


@router.post("/cv-versions/{version_id}/highlights")
async def highlights(version_id: str, req: HighlightsRequest):
    """Read-only (CV_PIPELINE_PLAN P1): the AI highlights built in the background, or the rule-based ones meanwhile.

    `highlightsStatus`: READY (AI result), PENDING (being built), FAILED (gave up), SKIPPED (no LLM / not allowed).
    A CV parsed before background highlights existed is queued on its first read.
    """
    if hit := await cache.get_highlights(version_id):
        return hit
    state = await cv_repository.parse_state(version_id)
    if state is None or state[0] != "PARSED":
        return {"versionId": version_id, "status": state[0] if state else "NOT_FOUND", "highlights": None,
                "highlightsStatus": None}
    parsed = state[1]
    others = await _other_skills(parsed)
    if parsed.get("highlights"):
        answer = {"versionId": version_id, "status": "PARSED", "highlights": parsed["highlights"],
                  "highlightsStatus": "READY", "otherSkills": others}
        await cache.set_highlights(version_id, answer)
        return answer
    status = parsed.get("highlightsStatus")
    if status is None and may_send_cv_content():
        try:
            await bus.publish("cv.enrich.requested", {"cvVersionId": version_id})
            await cv_repository.set_highlights_status(version_id, "PENDING")
            status = "PENDING"
        except bus.BusUnavailable:
            log.warning("CV highlights not queued yet: event bus not connected")
    # Rule-based view from the masked copy: the same text the assistant context and the model may see.
    masked = parsed.get("masked") or mask_sections(parsed.get("sections", {}), req.fullName)
    answer = {"versionId": version_id, "status": "PARSED", "highlights": cv_highlights.rule_based(masked).model_dump(),
              "highlightsStatus": status or "SKIPPED", "otherSkills": others}
    if answer["highlightsStatus"] in ("SKIPPED", "FAILED"):  # settled; PENDING must be read again until it changes
        await cache.set_highlights(version_id, answer)
    return answer


async def _other_skills(parsed: dict) -> list[str]:
    """Skills the CV lists that are not in the dictionary (cv_parser.other_skills). Optional: never fails the read."""
    try:
        return other_skills((parsed.get("sections") or {}).get("skills"), await skill_dictionary())
    except Exception as exc:  # the profile must still show the highlights
        log.warning("other skills skipped (%s)", type(exc).__name__)
        return []
