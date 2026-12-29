"""Synthetic numbers, not economic data."""
import json

import pytest

from gem import recession as r, update as core


def months(n, start=2020):
    return [f"{start + i // 12}-{i % 12 + 1:02d}" for i in range(n)]


def test_rise_is_measured_from_the_low_of_the_year_before():
    rate = [(p, 10.0) for p in months(15)] + [("2021-04", 13.0)]
    out = r.rise_from_low(rate)
    assert out[0] == ("2021-03", 0.0) and out[-1] == ("2021-04", 1.0)  # average (10 + 10 + 13) / 3


def test_rise_needs_every_month():
    rate = [(p, 10.0) for p in months(20) if p != "2020-05"]
    assert r.rise_from_low(rate)[0][0] == "2021-08"  # the average of July 2020 is the first complete one after the gap


def test_monthly_average_leaves_out_unfinished_months():
    daily = [("2020-01-20", 9.0), ("2020-02-03", 1.0), ("2020-02-04", 2.0), ("2020-03-02", 5.0)]
    assert r.monthly(daily, "2020-03-10") == [("2020-02", 1.5)]


def test_two_year_change_ends_with_the_last_finished_month():
    steps = [("2020-01-15", 1.0), ("2022-03-10", 2.0), ("2022-03-20", 2.5), ("2022-05-02", 4.0)]
    out = dict(r.change_2y(steps, "2022-05-20"))
    assert out == {"2022-02": 0.0, "2022-03": 1.5, "2022-04": 1.5}


def test_dates_start_after_the_peak():
    q = [f"{y}-Q{i}" for y in (2001, 2002, 2003) for i in (1, 2, 3, 4)]
    assert r.past(list(zip(q, [100, 101, 102, 103, 104, 102, 100, 98, 99, 100, 101, 102]))) == [
        {"from": "2002-Q2", "to": "2002-Q4", "depth_pct": -5.8}]


def test_wrong_series_is_refused(monkeypatch):
    monkeypatch.setattr(r.ecb, "fetch", lambda *_: None)
    monkeypatch.setattr(r.ecb, "parse", lambda _: {"k": {"dims": {"TITLE": "Credit standards-Impact of bank competition-Enterprise"}, "obs": []}})
    with pytest.raises(ValueError, match="unexpected title"):
        r.from_ecb("lending_standards")


def test_failure_keeps_the_stored_file(tmp_path, monkeypatch):
    monkeypatch.setattr(core, "ROOT", tmp_path)
    doc = lambda obs: {"recessions": [], "indicators": {"profits": {"series": obs}}}  # noqa: E731
    full = [(p, 1.0) for p in months(24)]
    monkeypatch.setattr(r, "build", lambda now: doc(full))
    assert r.update()["status"] == "ok"
    path = tmp_path / "data/recession/monitor.json"
    before = path.read_bytes()

    def down(now):
        raise OSError("down")
    for bad in (down, lambda now: doc(full[:-1])):
        monkeypatch.setattr(r, "build", bad)
        assert r.update()["status"] == "failed"
        assert path.read_bytes() == before
