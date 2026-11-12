from __future__ import annotations

import logging

from fastapi import APIRouter, Depends

from ...adapters.llm_gateway import build_gateway
from ...repositories import cv_repository
from ...schemas.cv_highlights import HighlightsRequest
from ...services import cv_highlights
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
    """Projects, achievements, GPA, certificates, experience of one parsed CV version (cached once AI-built)."""
    state = await cv_repository.parse_state(version_id)
    if state is None or state[0] != "PARSED":
        return {"versionId": version_id, "status": state[0] if state else "NOT_FOUND", "highlights": None}
    parsed = state[1]
    cached = parsed.get("highlights")
    if cached:
        return {"versionId": version_id, "status": "PARSED", "highlights": cached}
    sections = parsed.get("sections", {})
    gateway = build_gateway()
    if not gateway.enabled:
        return {"versionId": version_id, "status": "PARSED", "highlights": cv_highlights.rule_based(sections).model_dump()}
    try:
        result = await cv_highlights.extract(gateway, sections, req.fullName)
    except Exception as exc:
        log.warning("CV highlights fell back to rules: %s: %s", type(exc).__name__, str(exc)[:200])
        return {"versionId": version_id, "status": "PARSED", "highlights": cv_highlights.rule_based(sections).model_dump()}
    await cv_repository.save_highlights(version_id, result.model_dump())
    return {"versionId": version_id, "status": "PARSED", "highlights": result.model_dump()}
