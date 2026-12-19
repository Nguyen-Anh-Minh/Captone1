"""Trend Intelligence (OBJ-09) and Future Skill Demand forecasting (OBJ-10) over real, dated job postings.

Pure functions, no I/O: the route reads the AI views of migration 0040 and passes plain rows in.
Rows come per posting DAY and are bucketed into periods: months when the data spans >= 4 months, otherwise ISO weeks
(a one-month crawl still gives 4-5 points). Demand of a skill in a period = share of that period's postings that mention
it. Shares, not counts, so a period with more crawled postings does not look like more demand.

Trend: recent window vs the window before it, two-proportion z-test; a change counts only if it is both large
(|relative change| >= 20 %) and statistically significant (p < 0.05). Otherwise STABLE.
Forecast: least-squares line through the monthly shares, extrapolated 1..3 months, with a prediction interval from
the residual error (Student t). Few months or few postings -> INSUFFICIENT, never a confident number.
Every result carries the numbers it rests on (months, postings, R^2) so the page can show the evidence.
"""
from __future__ import annotations

import math
from collections import defaultdict
from datetime import date, datetime, timedelta
from typing import Any, Iterable

MIN_MONTH_POSTINGS = 30      # a period (week/month) with fewer postings is too noisy to use
MIN_SKILL_MENTIONS = 20      # total mentions below this -> INSUFFICIENT
MIN_TREND_MONTHS = 3
MIN_FORECAST_MONTHS = 4
REL_CHANGE = 0.20
# The only dataset with posting dates (TopCV IT 2026) holds IT postings. A skill with no sector (an unmapped term such
# as "backend", or a cross-sector one) is counted in that sector only: shown under another sector it was IT data.
DATED_SECTOR = "Công nghệ thông tin"
Z_95 = 1.96
# two-sided 95 % Student t quantiles by degrees of freedom (df >= 30 -> normal)
_T95 = {1: 12.706, 2: 4.303, 3: 3.182, 4: 2.776, 5: 2.571, 6: 2.447, 7: 2.365, 8: 2.306, 9: 2.262, 10: 2.228,
        12: 2.179, 15: 2.131, 20: 2.086, 25: 2.060, 30: 2.042}
METHOD = "market-trends-1.0"


def _t95(df: int) -> float:
    if df >= 30:
        return Z_95
    keys = sorted(k for k in _T95 if k <= df)
    return _T95[keys[-1]] if keys else _T95[1]


MONTH_SPAN_DAYS = 120   # data spanning fewer days than this is bucketed by week


def _day(v: Any) -> date:
    if isinstance(v, datetime):
        return v.date()
    if isinstance(v, date):
        return v
    return date.fromisoformat(str(v)[:10])


def _bucket(d: date, granularity: str) -> str:
    if granularity == "month":
        return d.strftime("%Y-%m")
    return (d - timedelta(days=d.weekday())).isoformat()  # Monday of the ISO week


def _add_periods(p: str, k: int, granularity: str) -> str:
    if granularity == "month":
        y, m = int(p[:4]), int(p[5:7])
        m0 = (y * 12 + m - 1) + k
        return f"{m0 // 12:04d}-{m0 % 12 + 1:02d}"
    return (date.fromisoformat(p) + timedelta(weeks=k)).isoformat()


def granularity_of(totals: list[dict]) -> str:
    days = [_day(r["day"]) for r in totals]
    if not days:
        return "month"
    return "month" if (max(days) - min(days)).days >= MONTH_SPAN_DAYS else "week"


def build_series(totals: Iterable[dict], skill_rows: Iterable[dict], granularity: str | None = None
                 ) -> tuple[list[str], dict[str, int], dict[str, dict], str]:
    """periods (usable, ascending), postings per period, {skill: {...counts}}, granularity. Partial edge periods
    (first/last week or month of a crawl) usually hold few postings and are dropped by MIN_PERIOD_POSTINGS."""
    totals = list(totals)
    g = granularity or granularity_of(totals)
    tot: dict[str, int] = defaultdict(int)
    for r in totals:
        tot[_bucket(_day(r["day"]), g)] += int(r["postings"])
    months = sorted(m for m, n in tot.items() if n >= MIN_MONTH_POSTINGS)
    usable = set(months)
    skills: dict[str, dict] = {}
    for r in skill_rows:
        m = _bucket(_day(r["day"]), g)
        if m not in usable:
            continue
        s = skills.setdefault(r["skill"], {"sector": r.get("sector"), "inDictionary": bool(r.get("in_dictionary", True)),
                                           "counts": defaultdict(int)})
        s["counts"][m] += int(r["postings"])
    return months, dict(tot), skills, g


def _two_prop_p(x1: int, n1: int, x2: int, n2: int) -> float:
    if not n1 or not n2:
        return 1.0
    p = (x1 + x2) / (n1 + n2)
    se = math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2))
    if se == 0:
        return 1.0
    z = abs(x2 / n2 - x1 / n1) / se
    return math.erfc(z / math.sqrt(2))  # two-sided


def trend_of(months: list[str], tot: dict[str, int], counts: dict[str, int]) -> dict:
    series = [{"period": m, "postings": counts.get(m, 0), "total": tot[m],
               "share": round(counts.get(m, 0) / tot[m], 4)} for m in months]
    mentions = sum(counts.get(m, 0) for m in months)
    out = {"series": series, "mentions": mentions, "periods": len(months)}
    if len(months) < MIN_TREND_MONTHS or mentions < MIN_SKILL_MENTIONS:
        return {**out, "label": "INSUFFICIENT", "reason": "Chưa đủ kỳ dữ liệu hoặc số tin nhắc tới kỹ năng"}
    w = min(3, len(months) // 2)
    prev, recent = months[-2 * w:-w], months[-w:]
    x1, n1 = sum(counts.get(m, 0) for m in prev), sum(tot[m] for m in prev)
    x2, n2 = sum(counts.get(m, 0) for m in recent), sum(tot[m] for m in recent)
    s1, s2 = x1 / n1, x2 / n2
    rel = (s2 - s1) / s1 if s1 else (1.0 if s2 else 0.0)
    p = _two_prop_p(x1, n1, x2, n2)
    label = "STABLE"
    if p < 0.05 and rel >= REL_CHANGE:
        label = "RISING"
    elif p < 0.05 and rel <= -REL_CHANGE:
        label = "DECLINING"
    return {**out, "label": label, "previousShare": round(s1, 4), "recentShare": round(s2, 4),
            "relativeChange": round(rel, 3), "pValue": round(p, 4), "windows": {"previous": prev, "recent": recent}}


def forecast_of(months: list[str], tot: dict[str, int], counts: dict[str, int], horizon: int = 3,
                granularity: str = "month") -> dict:
    n = len(months)
    mentions = sum(counts.get(m, 0) for m in months)
    if n < MIN_FORECAST_MONTHS or mentions < MIN_SKILL_MENTIONS:
        return {"status": "INSUFFICIENT", "reason": f"Cần ít nhất {MIN_FORECAST_MONTHS} kỳ dữ liệu và {MIN_SKILL_MENTIONS} tin",
                "periods": n, "mentions": mentions}
    xs = list(range(n))
    ys = [counts.get(m, 0) / tot[m] for m in months]
    mx, my = sum(xs) / n, sum(ys) / n
    sxx = sum((x - mx) ** 2 for x in xs)
    slope = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sxx
    icpt = my - slope * mx
    fitted = [icpt + slope * x for x in xs]
    sse = sum((y - f) ** 2 for y, f in zip(ys, fitted))
    sst = sum((y - my) ** 2 for y in ys)
    r2 = 1 - sse / sst if sst > 0 else 0.0
    s = math.sqrt(sse / (n - 2)) if n > 2 else 0.0
    t = _t95(n - 2)
    points = []
    for h in range(1, horizon + 1):
        x0 = n - 1 + h
        yhat = icpt + slope * x0
        half = t * s * math.sqrt(1 + 1 / n + (x0 - mx) ** 2 / sxx)
        points.append({"period": _add_periods(months[-1], h, granularity), "share": round(min(max(yhat, 0.0), 1.0), 4),
                       "low": round(min(max(yhat - half, 0.0), 1.0), 4), "high": round(min(max(yhat + half, 0.0), 1.0), 4)})
    last = ys[-1]
    width = points[-1]["high"] - points[-1]["low"]
    rel_width = width / last if last > 0 else float("inf")
    confidence = "HIGH" if granularity == "month" and n >= 9 and rel_width <= 0.5 else "MEDIUM" if n >= 6 and rel_width <= 1.0 else "LOW"
    direction = "UP" if slope > 0 and points[-1]["low"] > last else "DOWN" if slope < 0 and points[-1]["high"] < last else "FLAT"
    unit = "tháng" if granularity == "month" else "tuần"
    return {"status": "OK", "method": "ols-linear-share", "granularity": granularity, "horizon": horizon, "history": [
        {"period": m, "share": round(y, 4)} for m, y in zip(months, ys)],
        "points": points, "slopePerMonth": round(slope, 5), "r2": round(r2, 3), "periods": n, "mentions": mentions,
        "direction": direction, "confidence": confidence,
        "signals": [f"{n} {unit} dữ liệu, {mentions} tin nhắc tới kỹ năng", f"độ dốc {slope * 100:+.2f} điểm %/{unit}",
                    f"R² = {r2:.2f}"],
        "uncertainty": f"Khoảng 95% của mô hình tuyến tính trên {n} {unit}; chỉ phản ánh dữ liệu đã thu thập, không tính sự kiện mới."}


def analyse(totals: Iterable[dict], skill_rows: Iterable[dict], *, sector: str | None = None, limit: int = 15,
            horizon: int = 3, granularity: str | None = None) -> dict:
    months, tot, skills, g = build_series(totals, skill_rows, granularity)
    rows = []
    for name, info in skills.items():
        if sector and info["sector"] != sector and not (info["sector"] is None and sector == DATED_SECTOR):
            continue
        tr = trend_of(months, tot, info["counts"])
        rows.append({"skill": name, "sector": info["sector"], "inDictionary": info["inDictionary"], **tr})
    ranked = sorted((r for r in rows if r["label"] != "INSUFFICIENT"), key=lambda r: -r["series"][-1]["share"])
    rising = sorted((r for r in rows if r["label"] == "RISING"), key=lambda r: -r["relativeChange"])
    declining = sorted((r for r in rows if r["label"] == "DECLINING"), key=lambda r: r["relativeChange"])
    emerging = [r for r in rising if not r["inDictionary"]]
    return {"method": METHOD, "granularity": g, "periods": months,
            "periodTotals": [{"period": m, "postings": tot[m]} for m in months],
            "thresholds": {"minPeriodPostings": MIN_MONTH_POSTINGS, "minSkillMentions": MIN_SKILL_MENTIONS,
                           "relativeChange": REL_CHANGE, "pValue": 0.05},
            "top": ranked[:limit], "rising": rising[:limit], "declining": declining[:limit], "emerging": emerging[:limit],
            "insufficient": sum(1 for r in rows if r["label"] == "INSUFFICIENT"), "skills": len(rows),
            "datedSector": DATED_SECTOR}


def forecast(totals: Iterable[dict], skill_rows: Iterable[dict], skill_names: list[str], horizon: int = 3,
             granularity: str | None = None) -> dict:
    months, tot, skills, g = build_series(totals, skill_rows, granularity)
    out = {}
    lookup = {k.lower(): k for k in skills}
    for name in skill_names:
        key = lookup.get(name.lower())
        out[name] = forecast_of(months, tot, skills[key]["counts"], horizon, g) if key else {
            "status": "INSUFFICIENT", "reason": "Kỹ năng không xuất hiện trong dữ liệu", "periods": len(months), "mentions": 0}
    return {"method": METHOD, "granularity": g, "periods": months, "forecasts": out}
