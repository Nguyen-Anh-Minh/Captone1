"""
DEVELOPMENT STUB - NOT THE REAL OKF.

Lets the team run the full CV -> match -> roadmap flow before the real OKF is wired in.
Its output is tagged version="STUB-NOT-OKF" so it can never be mistaken for real OKF scores.
Set OKF_MODE=http or OKF_MODE=python to use the real module.
"""


async def okf_stub(payload: dict) -> dict:
    cand = {s["name"].lower() for s in payload["candidate"]["skills"]}
    job = payload["job"]["skills"]
    matched = [s["name"] for s in job if s["name"].lower() in cand]
    missing = [s["name"] for s in job if s["name"].lower() not in cand]
    score = len(matched) / len(job) if job else 0.0
    return {
        "score": round(score, 4),
        "scale_max": 1.0,
        "matched_skills": matched,
        "missing_skills": missing,
        "factors": [{"type": "stub", "label": "Development stub: skill overlap only"}],
        "version": "STUB-NOT-OKF",
    }
