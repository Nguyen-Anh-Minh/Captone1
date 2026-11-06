from __future__ import annotations

from fastapi import APIRouter, Depends

from ...repositories import cv_repository
from ..deps import internal_only

router = APIRouter(prefix="/internal/ai", dependencies=[Depends(internal_only)])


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
