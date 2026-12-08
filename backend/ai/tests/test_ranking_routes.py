"""Student recommendations and HR ranking read one MatchingService result (same numbers on both sides); candidates
with too little evidence are neither ranked nor dropped; a job known not to fit never fills "Việc phù hợp"."""
from __future__ import annotations

import asyncio

from app.api.routes import employer


def result(score, *, sufficiency="SUFFICIENT", eligibility="VERIFICATION_REQUIRED", matched=("A",), coverage=0.6):
    return {"status": "SUCCESS", "okfScore": score, "displayScore": round(score * 100), "overallScore": round(score * 100),
            "dataSufficiency": sufficiency, "eligibilityStatus": eligibility, "matchedSkills": list(matched),
            "missingSkills": [], "evidenceCoverage": coverage, "scoreRange": [0, 100], "okfVersion": "okf-2.0.0"}


def wire(monkeypatch, by_key, calls=None):
    async def get(cv_version_id, job, user=None, **kw):
        return by_key[(cv_version_id, job)]

    async def cv_context(cv):
        if calls is not None:
            calls.append(cv)
        return {"status": "READY", "features": {}, "levels": "x", "parser": "2"}
    async def no_log(*a, **k):
        return None
    monkeypatch.setattr(employer.matching, "get", get)
    monkeypatch.setattr(employer.matching, "cv_context", cv_context)
    monkeypatch.setattr(employer, "log_ai", no_log)


def test_talent_keeps_insufficient_candidates_apart_and_unranked(monkeypatch):
    wire(monkeypatch, {("c1", "j"): result(0.5), ("c2", "j"): result(0.8), ("c3", "j"): result(0.1, sufficiency="INSUFFICIENT"),
                       ("c4", "j"): result(0.9, sufficiency="INSUFFICIENT")})
    req = employer.TalentRequest(jobId="j", candidates=[employer.TalentCandidate(ref=f"r{i}", cvVersionId=f"c{i}")
                                                        for i in range(1, 5)])
    out = asyncio.run(employer.talent(req))
    assert [r["ref"] for r in out["results"]] == ["r2", "r1"]
    assert [r["ref"] for r in out["insufficientData"]] == ["r3", "r4"]           # by ref, not by score


def test_student_and_hr_get_the_same_numbers(monkeypatch):
    same = result(0.73)
    wire(monkeypatch, {("cv", "j"): same})
    hr = asyncio.run(employer.talent(employer.TalentRequest(
        jobId="j", candidates=[employer.TalentCandidate(ref="r", cvVersionId="cv")])))["results"][0]

    async def open_job_ids(limit, sectors=None):
        return ["j"]
    monkeypatch.setattr(employer.job_repository, "open_job_ids", open_job_ids)
    student = asyncio.run(employer.recommend(employer.RecommendRequest(cvVersionId="cv", sectors=["x"])))["results"][0]
    for key in ("okfScore", "overallScore", "scoreRange", "evidenceCoverage", "eligibilityStatus", "dataSufficiency"):
        assert hr[key] == student[key]


def test_recommend_does_not_fill_the_list_with_jobs_that_do_not_fit(monkeypatch):
    wire(monkeypatch, {("cv", "ok"): result(0.7), ("cv", "notmet"): result(0.6, eligibility="REQUIREMENTS_NOT_MET"),
                       ("cv", "none"): result(0.0, matched=())})

    async def open_job_ids(limit, sectors=None):
        return ["ok", "notmet", "none"]

    async def no_adjacent(cv, rest):
        return [r["jobId"] for r in rest]
    monkeypatch.setattr(employer.job_repository, "open_job_ids", open_job_ids)
    monkeypatch.setattr(employer, "_adjacent", no_adjacent)
    out = asyncio.run(employer.recommend(employer.RecommendRequest(cvVersionId="cv", sectors=["x"])))
    assert [r["jobId"] for r in out["results"]] == ["ok"]
    assert set(out["adjacent"]) == {"notmet", "none"}                            # still discoverable, not as a fit


def test_recommend_reads_the_cv_once_for_all_jobs(monkeypatch):
    calls: list[str] = []
    wire(monkeypatch, {("cv", f"j{i}"): result(0.5 + i / 100) for i in range(12)}, calls)

    async def open_job_ids(limit, sectors=None):
        return [f"j{i}" for i in range(12)]
    monkeypatch.setattr(employer.job_repository, "open_job_ids", open_job_ids)
    monkeypatch.setattr(employer, "_adjacent", lambda cv, rest: asyncio.sleep(0, []))
    out = asyncio.run(employer.recommend(employer.RecommendRequest(cvVersionId="cv", sectors=["x"], limit=3)))
    assert calls == ["cv"]                                                       # not 12 times (TC-PERF-API-001)
    assert [r["jobId"] for r in out["results"]] == ["j11", "j10", "j9"]          # same ranking as before


def test_recommend_with_a_cv_not_parsed_yet_returns_nothing(monkeypatch):
    async def cv_context(cv):
        return {"status": "PROCESSING"}
    monkeypatch.setattr(employer.matching, "cv_context", cv_context)
    out = asyncio.run(employer.recommend(employer.RecommendRequest(cvVersionId="cv", sectors=["x"])))
    assert out == {"cvVersionId": "cv", "results": [], "adjacent": []}


def test_recommend_leaves_jobs_with_too_little_evidence_out_of_the_list(monkeypatch):
    wire(monkeypatch, {("cv", "ok"): result(0.5), ("cv", "thin"): result(0.9, sufficiency="INSUFFICIENT")})

    async def open_job_ids(limit, sectors=None):
        return ["ok", "thin"]

    async def no_adjacent(cv, rest):
        return [r["jobId"] for r in rest]
    monkeypatch.setattr(employer.job_repository, "open_job_ids", open_job_ids)
    monkeypatch.setattr(employer, "_adjacent", no_adjacent)
    out = asyncio.run(employer.recommend(employer.RecommendRequest(cvVersionId="cv", sectors=["x"])))
    assert [r["jobId"] for r in out["results"]] == ["ok"]                       # a higher score is not enough
    assert out["adjacent"] == ["thin"]


def test_recommendation_pool_keeps_a_share_for_jobs_posted_on_scip(monkeypatch):
    from app.repositories import job_repository
    calls = []

    async def fake_fetch(sql, *args):
        calls.append((sql, args))
        if "<> 'DATASET'" in sql:
            return [{"id": "p1"}, {"id": "p2"}]                                   # fewer SCIP jobs than their share
        return [{"id": f"d{i}"} for i in range(args[-1])]
    monkeypatch.setattr(job_repository, "fetch", fake_fetch)
    ids = asyncio.run(job_repository.open_job_ids(10, ["IT"]))
    assert ids[:2] == ["p1", "p2"]
    assert calls[0][1][-1] == 6 and calls[1][1][-1] == 8                         # unused share goes to datasets
    assert len(ids) == 10 and all("j.sector IN (%s)" in sql for sql, _ in calls)
