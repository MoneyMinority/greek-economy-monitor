"""Synthetic fixtures: these numbers are not economic data."""
from gem.providers import ecb, eurostat
from gem.validate import check


def test_eurostat_missing_is_not_zero():
    js = {"id": ["geo", "time"], "size": [2, 3],
          "dimension": {"geo": {"category": {"index": {"AA": 0, "BB": 1}}},
                        "time": {"category": {"index": {"2020-01": 0, "2020-02": 1, "2020-03": 2}}}},
          "value": {"0": 1.5, "2": 0, "4": 9}, "status": {"2": "p"}}
    s = eurostat.parse(js)
    assert s["AA"]["obs"] == [("2020-01", 1.5, ""), ("2020-03", 0, "p")]
    assert s["BB"]["obs"] == [("2020-02", 9, "")]


def test_ecb_skips_empty():
    text = "KEY,TIME_PERIOD,OBS_VALUE,OBS_STATUS\nX,2020-02,2,A\nX,2020-01,1,A\nX,2020-03,,M\n"
    assert ecb.parse(text)["X"]["obs"] == [("2020-01", 1.0, "A"), ("2020-02", 2.0, "A")]


def test_validation():
    assert check([("2020-Q4", 1, ""), ("2021-Q1", 2, "")], "Q") == []
    assert "gap" in check([("2020-01", 1, ""), ("2020-03", 2, "")], "M")[0]
    assert "duplicate" in check([("2020-01", 1, ""), ("2020-01", 2, "")], "M")[0]
    assert "minimum" in check([("2020-01", -1, "")], "M", minimum=0)[0]

