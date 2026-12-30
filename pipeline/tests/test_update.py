"""Update behaviour with a fake provider. Synthetic numbers, not economic data."""
import json
from datetime import date

import pytest

from gem import http, update as u

IND = {"id": "x", "frequency": "M", "retrieval": {"provider": "eurostat", "dataset": "d", "params": {}, "geo": {"EL": "EL"}},
       "plausible_range": [0, 100], "known_gaps": [], "transformations": ["original", "change"], "headline": "original",
       "decimals": 1, "expected_publication_lag_days": 30}


@pytest.fixture
def run(tmp_path, monkeypatch):
    monkeypatch.setattr(u, "ROOT", tmp_path)

    def _run(series, ind=IND):
        def fake(_):
            if isinstance(series, Exception):
                raise series
            return "url", "raw", "json", series, None
        monkeypatch.setattr(u, "fetch", fake)
        return u.update(ind)
    _run.file = tmp_path / "data/processed/x.json"
    _run.root = tmp_path
    return _run


GOOD = {"EL": [("2026-01", 10, ""), ("2026-02", 11, "")]}


@pytest.mark.parametrize("bad", [
    http.FetchError("provider is down"),
    ValueError("unexpected format"),
    {},                                                # series missing
    {"EL": []},                                        # empty
    {"EL": [("2026-01", 10, ""), ("2026-02", 900, "")]},  # implausible
    {"EL": [("2026-01", 10, "")]},                     # latest period disappeared
])
def test_bad_data_never_replaces_good_data(run, bad):
    assert run(GOOD)["status"] == "ok"
    before = run.file.read_bytes()
    assert run(bad)["status"] == "failed"
    assert run.file.read_bytes() == before
    assert not (run.root / "data/revisions").exists()


def test_revision_is_logged(run):
    run(GOOD)
    r = run({"EL": [("2026-01", 10.5, ""), ("2026-02", 11, ""), ("2026-03", 12, "")]})
    assert (r["status"], r["revised_values"], r["new_periods"]) == ("ok", 1, 1)
    assert (run.root / "data/revisions/x.csv").read_text().splitlines()[1].endswith("EL,2026-01,10,10.5")


def test_overdue_depends_on_the_release_schedule(run):
    run(GOOD)  # March ends on the 31st, plus 30 days, plus 7 days of grace
    assert json.loads(run.file.read_text())["next_release_by"] == {"EL": "2026-05-07"}
    assert u.write_status([IND], date(2026, 5, 7))["x"]["overdue"] == []
    assert u.write_status([IND], date(2026, 5, 8))["x"]["overdue"] == ["EL"]


def test_registry_is_consistent():
    inds = json.loads((u.Path(__file__).parents[2] / "registry/indicators.json").read_text(encoding="utf-8"))["indicators"]
    assert len({i["id"] for i in inds}) == len(inds) == 27
    for i in inds:
        assert i["headline"] in i["transformations"]
        if "%" in i["unit"]:  # never a growth rate of a rate
            assert not [t for t in i["transformations"] if "pct" in t or t == "index_100"]


def test_ecb_series_per_area(monkeypatch):
    asked = []
    monkeypatch.setattr(u.ecb, "fetch", lambda flow, key: asked.append(key) or key)
    monkeypatch.setattr(u.ecb, "parse", lambda raw: {raw: {"obs": [("2026-Q1", 1.0 if raw == "greek" else 2.0, "")]}})
    out = u.fetch({"retrieval": {"provider": "ecb", "flow": "F", "keys": {"EL": "greek", "EA": "euro"}, "geo": {"EL": "GR", "EA": "I10"}}})[3]
    assert asked == ["greek", "euro"] and out["EL"][0][1] == 1.0 and out["EA"][0][1] == 2.0


def test_combined_series_use_the_right_second_input(monkeypatch):
    monkeypatch.setattr(u.eurostat, "fetch", lambda dataset, params: {"d": dataset})
    monkeypatch.setattr(u.eurostat, "parse", lambda js: {g: {"dims": {"geo": g}, "obs": [("2026-01", v, "p")]}
                                                         for g, v in ({"EL": 5.0, "EA": 4.0} if js["d"] == "y" else {"DE": 3.0}).items()})
    r = {"provider": "eurostat", "dataset": "y", "params": {}, "geo": {"EL": "EL", "EA": "EA"},
         "combine": {"op": "minus", "dataset": "ref", "params": {}, "reference": "DE"}}
    assert u.fetch({"retrieval": r})[3] == {"EL": [("2026-01", 2.0, "p")], "EA": [("2026-01", 1.0, "p")]}


def test_living_standards_queries_name_every_dimension():
    """The definitions that must not change by accident: median and not mean, whole population, current AROPE, EU = 100."""
    inds = {i["id"]: i["retrieval"] for i in u.load_registry()}
    assert (inds["median_income"]["dataset"], inds["median_income"]["params"]["statinfo"]) == ("ilc_di03", "MED_EI")
    assert (inds["income_inequality"]["dataset"], inds["income_inequality"]["params"]["age"]) == ("ilc_di12", "TOTAL")
    assert (inds["poverty_risk"]["dataset"], inds["poverty_risk"]["params"]["unit"]) == ("ilc_peps01n", "PC")
    gdp, aic = inds["gdp_per_capita_pps"], inds["actual_individual_consumption"]
    assert aic["dataset"] == gdp["dataset"] and aic["params"]["indic_ppp"] == gdp["params"]["indic_ppp"]
    assert (gdp["params"]["ppp_cat18"], aic["params"]["ppp_cat18"]) == ("GDP", "A01")
