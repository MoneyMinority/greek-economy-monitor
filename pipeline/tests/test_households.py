"""Synthetic numbers, not economic data."""
import json

import pytest

from gem import households as h, update as core

QUARTERS = [f"{y}-Q{q}" for y in (2021, 2022) for q in (1, 2, 3, 4)]


def test_quarter_needs_all_three_months():
    months = [("2021-01", 1), ("2021-02", 2), ("2021-03", 6), ("2021-04", 5), ("2021-06", 5)]
    assert h.quarterly(months) == [("2021-Q1", 3)]


def test_period_is_the_newest_that_all_series_have():
    series = {n: [(q, 100.0) for q in QUARTERS] for n in h.ORDER}
    series["wages"] = series["wages"][:-1]
    series["food"][-2] = ("2022-Q3", 112.34)
    d = h.build(series, {}, "now")
    assert d["period"] == d["periods"][-1] == "2022-Q3"
    assert d["change"]["food"] == 12.3 and d["change"]["wages"] == 0


def test_indices_keep_the_decimals_that_other_base_years_need():
    series = {n: [(q, 100.0) for q in QUARTERS] for n in h.ORDER}
    series["food"][-1] = ("2022-Q4", 112.3456784)
    assert h.build(series, {}, "now")["values"]["food"][-1] == 112.345678


def test_full_time_pay_compares_the_same_years(monkeypatch):
    monkeypatch.setattr(h.eurostat, "fetch", lambda *_: None)
    obs = [("2020", 9000, ""), ("2021", 10000, ""), ("2022", 11000, ""), ("2023", 12000, "")]
    monkeypatch.setattr(h.eurostat, "parse", lambda _: {"x": {"obs": obs}})
    annual = {"prices": {"2021": 50.0, "2022": 60.0, "2023": 70.0}, "rents": {"2021": 1.0, "2022": 1.0}}  # no rents for 2023 yet
    d = h.full_time_pay(annual)
    assert (d["year"], d["change"], d["prices_change"]) == ("2022", 10.0, 20.0)


def test_a_year_needs_all_four_quarters():
    assert h.yearly_mean([("2021-Q1", 1), ("2021-Q2", 2), ("2021-Q3", 3), ("2021-Q4", 6), ("2022-Q1", 9)]) == {"2021": 3}


def test_yearly_prices_must_match_the_months(monkeypatch):
    months = {n: [(q, 100.0 if q < "2022" else 120.0) for q in QUARTERS] for n in h.COICOP}
    monkeypatch.setattr(h.eurostat, "fetch", lambda *_: None)

    def official(last):
        monkeypatch.setattr(h.eurostat, "parse", lambda _: {c: {"dims": {"coicop18": c}, "obs": [("2021", 50.0, ""), ("2022", last, "")]} for c in h.COICOP.values()})
        return h.yearly_prices(months)
    assert official(60.0)["food"] == {"2021": 50.0, "2022": 60.0}
    with pytest.raises(ValueError, match="does not match"):
        official(61.0)


def test_failure_keeps_the_stored_file(tmp_path, monkeypatch):
    monkeypatch.setattr(core, "ROOT", tmp_path)
    good = {n: [(q, 100.0) for q in QUARTERS] for n in h.COICOP}
    for i in h.STORED.values():
        core.write(tmp_path / "data/processed" / f"{i}.json", json.dumps(
            {"derived": {"index_100": {"EL": [[q, 100.0] for q in QUARTERS]}}, "source_label_el": "s", "source_url": "u"}))
    monkeypatch.setattr(h, "price_indices", lambda: good)
    monkeypatch.setattr(h, "yearly_prices", lambda _: {"prices": {"2021": 100.0}})
    monkeypatch.setattr(h, "full_time_pay", lambda _: {})
    monkeypatch.setattr(h, "hardship", lambda now: {"year": "2025", "indicators": {}, "retrieved_at": now})
    assert h.update()["status"] == "ok"
    before = (tmp_path / "data/households/costs.json").read_bytes()

    def down():
        raise OSError("down")
    for bad in (down, lambda: {**good, "food": [(q, 900.0) for q in QUARTERS]}, lambda: {**good, "food": good["food"][:4]}):
        monkeypatch.setattr(h, "price_indices", bad)
        assert h.update()["status"] == "failed"
        assert (tmp_path / "data/households/costs.json").read_bytes() == before


def test_a_country_with_a_problem_keeps_its_stored_values():
    good, codes = [("2024", 10.0, ""), ("2025", 11.0, "")], {"DE": "DE", "IT": "IT", "CY": "CY", "BG": "BG"}
    fetched = {"DE": good, "IT": [("2025", 130.0, "")], "CY": good[1:]}
    stored = {"IT": {"2024": 20.0}, "CY": {str(y): 5.0 for y in range(2010, 2026)}}
    out = h.other_countries("x", fetched, codes, stored)
    assert out == {"DE": {"2024": 10.0, "2025": 11.0}, "IT": stored["IT"], "CY": stored["CY"]}  # no Bulgaria: nothing is made up


def test_hardship_year_needs_greece_and_the_euro_area(monkeypatch, tmp_path):
    core.write(tmp_path / "registry/countries.json", json.dumps({"countries": [{"code": c, "eurostat_code": c} for c in ("DE", "PT")]}))
    monkeypatch.setattr(core, "ROOT", tmp_path)

    def parse(dataset):
        years = {"EL": ("2023", "2024", "2025"), "EA21": ("2023", "2024") if dataset == "ilc_mdes02" else ("2023", "2024", "2025"),
                 "EU27_2020": ("2023",), "DE": ("2023",)}
        return {g: {"dims": {"geo": g}, "obs": [(y, 10.0, "b" if y == "2024" else "") for y in ys]} for g, ys in years.items()}
    monkeypatch.setattr(h.eurostat, "fetch", lambda dataset, _: dataset)
    monkeypatch.setattr(h.eurostat, "parse", parse)
    d = h.hardship("now")
    assert d["year"] == "2024"
    assert d["indicators"]["no_holiday"]["values"]["EA"] == {"2023": 10.0, "2024": 10.0}
    assert d["indicators"]["no_holiday"]["flags"] == {"EL": {"2024": "b"}, "EA": {"2024": "b"}}
    assert d["indicators"]["no_holiday"]["countries"] == {"DE": {"2023": 10.0}}
