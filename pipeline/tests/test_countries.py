"""Country files with a fake provider. Synthetic numbers, not economic data."""
import json

import pytest

from gem import countries, update as core

IND = {"id": "x", "frequency": "M", "headline": "original", "decimals": 1,
       "retrieval": {"dataset": "d", "params": {"s_adj": "SCA"}, "geo": {"EL": "EL"}},
       "countries": {"views": ["original"], "plausible_range": [0, 100], "s_adj_preference": ["SCA", "SA"]}}


def series(geo, adj, *values, flags=None):
    obs = [(f"2020-{i + 1:02d}", v, (flags or {}).get(i, "")) for i, v in enumerate(values)]
    return {f"{geo}.{adj}": {"dims": {"geo": geo, "s_adj": adj}, "obs": obs}}


@pytest.fixture
def run(tmp_path, monkeypatch):
    monkeypatch.setattr(core, "ROOT", tmp_path)
    (tmp_path / "registry").mkdir()
    (tmp_path / "registry/countries.json").write_text(json.dumps(
        {"countries": [{"code": c, "eurostat_code": c} for c in ("EL", "DE", "FR", "MT")]}))

    def _run(parsed):
        def fake(*_):
            if parsed is None:
                raise OSError("down")
        monkeypatch.setattr(countries.eurostat, "fetch", fake)
        monkeypatch.setattr(countries.eurostat, "parse", lambda _: parsed)
        path = tmp_path / "data/processed/countries/x.json"
        return countries.update(IND), json.loads(path.read_text()) if path.exists() else None
    return _run


def test_layout_adjustment_and_notes(run):
    r, d = run({**series("DE", "SCA", 1, 2, 3, flags={1: "b"}), **series("FR", "SA", 4, 5)})
    assert r["status"] == "ok" and d["unavailable"] == ["MT"]
    assert d["values"]["original"] == {"DE": [1, 2, 3], "FR": [4, 5, None]}
    assert d["countries"]["FR"]["seasonal_adjustment"] == "SA"
    assert "02/2020" in d["notes"]["DE"][0]


def test_bad_country_keeps_old_values_and_others_update(run):
    run({**series("DE", "SCA", 1, 2), **series("FR", "SCA", 4, 5)})
    r, d = run({**series("DE", "SCA", 1, 900), **series("FR", "SCA", 4, 6)})
    assert (r["status"], r["kept"]) == ("failed", ["DE"])
    assert d["values"]["original"] == {"DE": [1, 2], "FR": [4, 6]}


def test_country_that_disappears_is_kept(run):
    run({**series("DE", "SCA", 1, 2), **series("FR", "SCA", 4, 5)})
    r, d = run(series("FR", "SCA", 4, 5))
    assert r["kept"] == ["DE"] and d["values"]["original"]["DE"] == [1, 2]


def test_provider_down_leaves_file(run):
    _, before = run(series("DE", "SCA", 1, 2))
    r, after = run(None)
    assert r["status"] == "failed" and before == after
