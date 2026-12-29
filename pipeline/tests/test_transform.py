"""Synthetic numbers: these are not economic data."""
from datetime import date

import pytest

from gem.transform import derive, difference, headline, index_100, pct_change, rolling_average, rolling_sum, minus, share_of_last_4
from gem.validate import compare, end_date, shift, unusual_last_move


def test_shift_and_end_date():
    assert shift("2025-Q4", 1) == "2026-Q1" and shift("2026-Q1", -4) == "2025-Q1"
    assert shift("2026-01", -1) == "2025-12" and shift("2025-12", 12) == "2026-12"
    assert end_date("2026-Q4") == date(2026, 12, 31) and end_date("2024-02") == date(2024, 2, 29)


def test_changes_use_the_calendar_not_the_position():
    s = [("2020-01", 100), ("2020-03", 110)]  # February is missing
    assert pct_change(s, 1) == []
    assert difference(s, 2) == [("2020-03", 10)]
    assert rolling_average(s + [("2020-04", 120)]) == []


def test_percentage_and_point_changes_differ():
    s = [("2020-01", 10.0), ("2020-02", 11.0)]
    assert pct_change(s, 1)[0][1] == pytest.approx(10)
    assert difference(s, 1)[0][1] == pytest.approx(1)


def test_index_needs_a_complete_base_year():
    s = [(f"2021-Q{q}", v) for q, v in zip((1, 2, 3, 4), (90, 100, 100, 110))]
    assert index_100(s, "Q")[0] == ("2021-Q1", 90)
    assert index_100(s[:3], "Q") == []


def test_yoy_uses_calendar_adjusted_series():
    ind = {"frequency": "Q", "retrieval": {"geo": {"EL": "EL"}}, "transformations": ["original", "yoy_pct", "qoq_pct"],
           "headline": "yoy_pct", "decimals": 1}
    periods = ["2020-Q1", "2020-Q2", "2020-Q3", "2020-Q4", "2021-Q1"]
    series = {"EL.CA": [(p, v, "") for p, v in zip(periods, (100, 1, 1, 1, 120))],
              "EL.SCA": [(p, v, "") for p, v in zip(periods, (100, 100, 100, 100, 101))]}
    d = derive(ind, series)
    assert d["yoy_pct"]["EL"] == [("2021-Q1", 20)] and d["qoq_pct"]["EL"][-1] == ("2021-Q1", 1)
    assert headline(ind, series, d)["EL"]["previous"] is None


def test_headline_change_matches_what_is_displayed():
    ind = {"frequency": "M", "retrieval": {"geo": {"EL": "EL"}}, "headline": "original", "decimals": 1}
    h = headline(ind, {"EL": [("2020-01", 1.04, ""), ("2020-02", 1.16, "")]}, {})["EL"]
    assert (h["previous"], h["value"], h["change"]) == (1.0, 1.2, 0.2)


def test_compare_finds_revisions_and_lost_history():
    old = [(f"20{y:02d}", y, "") for y in range(10, 20)]
    assert compare(old, [*old[:-1], ("2019", 99, "")]) == ([], [("2019", 19, 99)])
    assert "went back" in compare(old, old[:-1])[0][0]
    assert "disappeared" in compare(old, old[3:])[0][0]


def test_unusual_move_is_a_warning():
    calm = [(f"{2000 + i}", i % 2, "") for i in range(30)]
    assert unusual_last_move(calm) is None
    assert "2030" in unusual_last_move([*calm, ("2030", 50, "")])


def test_rolling_sum_needs_every_month():
    s = [(f"2020-{m:02d}", 1.0) for m in range(1, 13)] + [("2021-01", 13.0)]
    assert rolling_sum(s, 12) == [("2020-12", 12.0), ("2021-01", 24.0)]
    assert rolling_sum(s[:5] + s[6:], 12) == []


def test_minus_and_share_leave_gaps():
    assert minus([("2020-01", 5, ""), ("2020-02", 6, "")], [("2020-02", 2, "")]) == [("2020-02", 4)]
    num, den = ([(f"2020-Q{q}", v, "") for q in range(1, 5)] for v in (-5, 100))
    assert share_of_last_4(num, den) == [("2020-Q4", -5)]
    assert share_of_last_4(num, den[1:]) == share_of_last_4(num[:2] + num[3:], den) == []
