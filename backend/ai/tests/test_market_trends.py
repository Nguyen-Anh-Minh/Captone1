"""OBJ-09/10: trend labels need size AND significance; forecasts carry an interval and refuse thin data."""
from app.services import market_trends as mt

MONTHS = ["2025-05", "2025-06", "2025-07", "2025-08", "2025-09", "2025-10"]


def data(counts_by_skill, total=1000, months=MONTHS):
    totals = [{"day": f"{m}-01", "postings": total} for m in months]
    rows = []
    for skill, counts in counts_by_skill.items():
        for m, c in zip(months, counts):
            rows.append({"day": f"{m}-01", "skill": skill, "sector": "Công nghệ thông tin", "in_dictionary": skill != "newtech", "postings": c})
    return totals, rows


def test_rising_declining_stable_and_insufficient():
    totals, rows = data({
        "React": [100, 105, 110, 160, 170, 180],     # 10.5 % -> 17 %: large and significant
        "jQuery": [120, 115, 110, 60, 55, 50],      # falls by half
        "Java": [150, 152, 149, 151, 150, 148],     # flat
        "Rust": [1, 2, 1, 3, 2, 2],                 # too few mentions
    })
    out = mt.analyse(totals, rows)
    labels = {r["skill"]: r["label"] for r in out["top"] + out["rising"] + out["declining"]}
    assert labels["React"] == "RISING" and labels["jQuery"] == "DECLINING" and labels["Java"] == "STABLE"
    assert out["insufficient"] == 1
    react = next(r for r in out["rising"] if r["skill"] == "React")
    assert react["pValue"] < 0.05 and react["relativeChange"] > 0.2 and len(react["series"]) == 6


def test_small_but_significant_change_is_not_called_rising():
    totals, rows = data({"Go": [300, 300, 300, 330, 330, 330]}, total=5000)  # +10 %: significant, not large enough
    assert mt.analyse(totals, rows)["top"][0]["label"] == "STABLE"


def test_months_with_too_few_postings_are_ignored():
    totals, rows = data({"Java": [5, 50, 50, 50, 50, 50]})
    totals[0]["postings"] = 10
    months, _, _, g = mt.build_series(totals, rows)
    assert months == MONTHS[1:] and g == "month"


def test_forecast_has_interval_and_direction():
    totals, rows = data({"React": [100, 120, 140, 160, 180, 200]})
    f = mt.forecast(totals, rows, ["React"])["forecasts"]["React"]
    assert f["status"] == "OK" and f["horizon"] == 3 and f["granularity"] == "month" and f["direction"] == "UP"
    p1, p3 = f["points"][0], f["points"][2]
    assert p1["period"] == "2025-11" and p3["period"] == "2026-01"
    assert p1["low"] <= p1["share"] <= p1["high"] and p3["high"] - p3["low"] >= p1["high"] - p1["low"]
    assert abs(p1["share"] - 0.22) < 0.005  # perfect line: 0.10 .. 0.20, next 0.22
    assert f["signals"] and f["uncertainty"]


def test_forecast_refuses_short_history_and_unknown_skill():
    totals, rows = data({"React": [100, 120, 140]}, months=MONTHS[:3])
    out = mt.forecast(totals, rows, ["React", "Cobol"])["forecasts"]
    assert out["React"]["status"] == "INSUFFICIENT" and out["Cobol"]["status"] == "INSUFFICIENT"


def test_emerging_lists_rising_skills_missing_from_the_dictionary():
    totals, rows = data({"newtech": [10, 12, 11, 60, 70, 80]})
    out = mt.analyse(totals, rows)
    assert [r["skill"] for r in out["emerging"]] == ["newtech"]


def test_one_month_crawl_is_bucketed_by_week():
    from datetime import date, timedelta
    start = date(2025, 12, 15)  # Monday
    totals, rows = [], []
    for i in range(35):           # 5 full weeks, 60 postings a day
        d = (start + timedelta(days=i)).isoformat()
        totals.append({"day": d, "postings": 60})
        rows.append({"day": d, "skill": "Python", "sector": None, "in_dictionary": True, "postings": 6 + (i // 7) * 3})
    out = mt.analyse(totals, rows)
    assert out["granularity"] == "week" and len(out["periods"]) == 5 and out["periods"][0] == "2025-12-15"
    assert out["rising"][0]["skill"] == "Python"
    f = mt.forecast(totals, rows, ["Python"])["forecasts"]["Python"]
    assert f["status"] == "OK" and f["granularity"] == "week" and f["points"][0]["period"] == "2026-01-19"
    assert f["confidence"] != "HIGH"  # five weekly points never earn HIGH


def test_sector_filter_keeps_unmapped_terms_only_in_the_dated_it_sector():
    totals, rows = data({"React": [100, 105, 110, 160, 170, 180]})
    for m in MONTHS:
        rows.append({"day": f"{m}-01", "skill": "backend", "sector": None, "in_dictionary": False, "postings": 80})
        rows.append({"day": f"{m}-01", "skill": "Kế toán thuế", "sector": "Kế toán - Tài chính", "in_dictionary": True, "postings": 60})
    it = {r["skill"] for r in mt.analyse(totals, rows, sector="Công nghệ thông tin")["top"]}
    acc = {r["skill"] for r in mt.analyse(totals, rows, sector="Kế toán - Tài chính")["top"]}
    assert {"React", "backend"} <= it and "Kế toán thuế" not in it
    assert acc == {"Kế toán thuế"}  # no IT term ("backend") leaks into another sector
    assert mt.analyse(totals, rows)["datedSector"] == "Công nghệ thông tin"
