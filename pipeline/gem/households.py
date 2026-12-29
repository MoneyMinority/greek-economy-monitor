"""Wages, prices and house prices in Greece since 2006, for the households page.

Writes data/households/costs.json: quarterly indices, average of 2021 = 100. Wages and
house prices come from the stored indicators; the price indices are fetched here.
Called by gem.update after the indicators. A problem leaves the stored file alone.
"""
import json
import logging
from datetime import datetime, timezone

from . import update as core
from .providers import eurostat
from .transform import BASE_YEAR, index_100
from .validate import check, compare

DATASET = "prc_hicp_minr"
START = "2006"  # first year that all six series have
UNIT = "I25"
COICOP = {"prices": "TOTAL", "food": "CP01", "rents": "CP041", "energy": "CP045"}
STORED = {"wages": "wages", "house_prices": "house_prices"}
ORDER = ["wages", "prices", "food", "rents", "energy", "house_prices"]
PLAUSIBLE = (40, 400)
SOURCE = ("Eurostat, εναρμονισμένος δείκτης τιμών (ΕνΔΤΚ)",
          "https://ec.europa.eu/eurostat/databrowser/view/prc_hicp_minr/default/table?lang=en")
log = logging.getLogger("gem.households")


def quarterly(monthly):
    """Average of the three months. No value if one is missing."""
    v, out = dict(monthly), []
    for q in sorted({f"{p[:4]}-Q{(int(p[5:]) + 2) // 3}" for p in v}):
        months = [v.get(f"{q[:4]}-{int(q[6]) * 3 - k:02d}") for k in (2, 1, 0)]
        if None not in months:
            out.append((q, sum(months) / 3))
    return out


def price_indices(unit=UNIT):
    """Greek consumer price indices by quarter, {id: [(period, value)]}, average of 2021 = 100."""
    parsed = eurostat.parse(eurostat.fetch(DATASET, {"geo": "EL", "unit": unit, "coicop18": sorted(COICOP.values())}))
    by_code = {s["dims"]["coicop18"]: s["obs"] for s in parsed.values()}
    out = {}
    for name, code in COICOP.items():
        if code not in by_code:
            raise ValueError(f"{name}: series missing from the response")
        if issues := check(by_code[code], "M"):
            raise ValueError(f"{name}: {'; '.join(issues)}")
        out[name] = index_100(quarterly([o[:2] for o in by_code[code]]), "Q")
    return out


def full_time_pay(prices):
    """Average annual gross pay of a full-time employee in euro, next to prices in the same years.

    A second measure of pay: it rose much less than pay per hour, and less than prices.
    """
    parsed = eurostat.parse(eurostat.fetch("nama_10_fte", {"geo": "EL", "unit": "EUR"}))
    if len(parsed) != 1:
        raise ValueError(f"full-time pay: expected one series, got {len(parsed)}")
    obs = [o for o in next(iter(parsed.values()))["obs"] if o[0] >= START]
    if issues := check(obs, "A", 5000, 100000):
        raise ValueError(f"full-time pay: {'; '.join(issues)}")
    pay, price = {o[0]: o[1] for o in obs}, dict(prices)
    last = max(y for y in pay if all(f"{y}-Q{q}" in price for q in range(1, 5)))
    return {"base": BASE_YEAR, "year": last, "values": {y: v for y, v in pay.items() if y <= last},
            "change": round((pay[last] / pay[BASE_YEAR] - 1) * 100, 1),
            "prices_change": round(sum(price[f"{last}-Q{q}"] for q in range(1, 5)) / 4 - 100, 1),
            "source": {"label_el": "Eurostat, μέσος ετήσιος μισθός πλήρους απασχόλησης",
                       "url": "https://ec.europa.eu/eurostat/databrowser/view/nama_10_fte/default/table?lang=en"}}


def build(series, sources, now):
    """The whole document. All six series must reach `period`, the newest quarter they share."""
    for name in ORDER:
        if issues := check([(p, v, "") for p, v in series[name] if p >= START], "Q", *PLAUSIBLE):
            raise ValueError(f"{name}: {'; '.join(issues)}")
    lookup = {n: dict(series[n]) for n in ORDER}
    period = min(max(v) for v in lookup.values())
    periods = sorted({p for v in lookup.values() for p in v if START <= p <= period})
    values = {n: [None if p not in v else round(v[p], 2) for p in periods] for n, v in lookup.items()}
    return {"base": BASE_YEAR, "period": period, "periods": periods, "values": values,
            "change": {n: round(v[period] - 100, 1) for n, v in lookup.items()}, "sources": sources, "retrieved_at": now}


def update():
    result = {"id": "households", "status": "failed", "issues": []}
    path = core.ROOT / "data/households/costs.json"
    try:
        series = price_indices()
        sources = {n: {"label_el": SOURCE[0], "url": SOURCE[1]} for n in COICOP}
        for name, ind_id in STORED.items():
            d = json.loads((core.ROOT / "data/processed" / f"{ind_id}.json").read_text(encoding="utf-8"))
            series[name] = [tuple(o) for o in d["derived"]["index_100"]["EL"]]
            sources[name] = {"label_el": d["source_label_el"], "url": d["source_url"]}
        sources["house_prices"]["label_el"] = "Τράπεζα της Ελλάδος, μέσω ΕΚΤ"  # only the Greek series is used here
        doc = build(series, {n: sources[n] for n in ORDER}, datetime.now(timezone.utc).isoformat(timespec="seconds"))
        doc["full_time_pay"] = full_time_pay(series["prices"])
        if path.exists():
            old = json.loads(path.read_text(encoding="utf-8"))
            for n in ORDER:
                before, after = ([(p, v) for p, v in zip(x["periods"], x["values"][n]) if v is not None] for x in (old, doc))
                result["issues"] += [f"{n}: {p}" for p in compare(before, after)[0]]
        if not result["issues"]:
            core.write(path, json.dumps(doc, ensure_ascii=False, indent=1))
            result["status"] = "ok"
    except Exception as exc:
        log.exception("households failed")
        result["issues"].append(f"{type(exc).__name__}: {exc}")
    return result
