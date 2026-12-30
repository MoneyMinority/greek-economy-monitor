"""Synthetic numbers, not economic data."""
import json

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
    d = h.full_time_pay([(q, 100.0 if q < "2022" else 120.0) for q in QUARTERS])  # no prices for 2023 yet
    assert (d["year"], d["change"], d["prices_change"]) == ("2022", 10.0, 20.0)


def test_failure_keeps_the_stored_file(tmp_path, monkeypatch):
    monkeypatch.setattr(core, "ROOT", tmp_path)
    good = {n: [(q, 100.0) for q in QUARTERS] for n in h.COICOP}
    for i in h.STORED.values():
        core.write(tmp_path / "data/processed" / f"{i}.json", json.dumps(
            {"derived": {"index_100": {"EL": [[q, 100.0] for q in QUARTERS]}}, "source_label_el": "s", "source_url": "u"}))
    monkeypatch.setattr(h, "price_indices", lambda: good)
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


def test_hardship_year_needs_greece_and_the_euro_area(monkeypatch):
    def parse(dataset):
        years = {"EL": ("2023", "2024", "2025"), "EA21": ("2023", "2024") if dataset == "ilc_mdes02" else ("2023", "2024", "2025"),
                 "EU27_2020": ("2023",)}
        return {g: {"dims": {"geo": g}, "obs": [(y, 10.0, "b" if y == "2024" else "") for y in ys]} for g, ys in years.items()}
    monkeypatch.setattr(h.eurostat, "fetch", lambda dataset, _: dataset)
    monkeypatch.setattr(h.eurostat, "parse", parse)
    d = h.hardship("now")
    assert d["year"] == "2024"
    assert d["indicators"]["no_holiday"]["values"]["EA"] == {"2023": 10.0, "2024": 10.0}
    assert d["indicators"]["no_holiday"]["flags"] == {"EL": {"2024": "b"}, "EA": {"2024": "b"}}
