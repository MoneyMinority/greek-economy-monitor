"""Data for the households page that are not indicators of the registry.

Writes data/households/hardship.json (see `hardship`) and data/households/costs.json: quarterly indices, average of 2021 = 100. Wages and
house prices come from the stored indicators; the price indices are fetched here.
Called by gem.update after the indicators. A problem leaves the
stored file alone.
"""
import json
import logging
from datetime import datetime, timezone

from . import update as core
from .providers import eurostat
from .transform import BASE_YEAR, index_100
from .validate import check, compare

DATASET = "prc_hicp_minr"
YEARLY = "prc_hicp_ainr"  # the same index as a yearly average, published with two decimals
START = "2006"  # first year that all six series have
UNIT = "I25"
COICOP = {"prices": "TOTAL", "food": "CP01", "rents": "CP041", "energy": "CP045"}
STORED = {"wages": "wages", "house_prices": "house_prices"}
ORDER = ["wages", "prices", "food", "rents", "energy", "house_prices"]
PLAUSIBLE = (40, 400)
AREAS = {"EL": "EL", "EA": "EA21", "EU27": "EU27_2020"}
HARDSHIP = {"housing_overburden": ("ilc_lvho07a", {"age": "TOTAL", "sex": "T"}),
            "utility_arrears": ("ilc_mdes07", {"hhcomp": "TOTAL"}),
            "unexpected_expense": ("ilc_mdes04", {"hhcomp": "TOTAL"}),
            "no_holiday": ("ilc_mdes02", {"hhcomp": "TOTAL"})}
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


def yearly_mean(quarters):
    """Average of the four quarters, {year: value}. No value for a year that is not complete."""
    v = {o[0]: o[1] for o in quarters}
    years = {y: [v.get(f"{y}-Q{q}") for q in (1, 2, 3, 4)] for y in sorted({p[:4] for p in v})}
    return {y: sum(x) / 4 for y, x in years.items() if None not in x}


def yearly_prices(series):
    """Official yearly average of the four price indices, {id: {year: value}}, checked against the months.

    A different scale does not matter: the page only divides one year by another.
    """
    parsed = eurostat.parse(eurostat.fetch(YEARLY, {"geo": "EL", "unit": "INX_A_AVG", "coicop18": sorted(COICOP.values())}))
    by_code = {s["dims"]["coicop18"]: s["obs"] for s in parsed.values()}
    out = {}
    for name, code in COICOP.items():
        obs = [o for o in by_code.get(code, []) if o[0] >= START]
        if issues := check(obs, "A", 10, 400):
            raise ValueError(f"{name} by year: {'; '.join(issues)}")
        out[name], own = {o[0]: o[1] for o in obs}, yearly_mean(series[name])
        shared = sorted(set(own) & set(out[name]))
        last = shared[-1]
        for y in shared:
            if abs(own[y] / own[last] / (out[name][y] / out[name][last]) - 1) > 0.002:
                raise ValueError(f"{name} {y}: the yearly average does not match the months")
    return out


def by_year(series):
    """What the page shows next to yearly pay: official averages for prices, four quarters for the rest."""
    return yearly_prices(series) | {n: {y: round(v, 6) for y, v in yearly_mean(series[n]).items() if y >= START} for n in STORED}


def full_time_pay(annual):
    """Average annual gross pay of a full-time employee in euro. `year` is the newest whole year that all series share.

    A second measure of pay: it rose much less than pay per hour, and less than prices.
    """
    parsed = eurostat.parse(eurostat.fetch("nama_10_fte", {"geo": "EL", "unit": "EUR"}))
    if len(parsed) != 1:
        raise ValueError(f"full-time pay: expected one series, got {len(parsed)}")
    obs = [o for o in next(iter(parsed.values()))["obs"] if o[0] >= START]
    if issues := check(obs, "A", 5000, 100000):
        raise ValueError(f"full-time pay: {'; '.join(issues)}")
    pay, price = {o[0]: o[1] for o in obs}, annual["prices"]
    last = max(y for y in pay if all(y in v for v in annual.values()))
    return {"base": BASE_YEAR, "year": last, "values": {y: v for y, v in pay.items() if y <= last},
            "change": round((pay[last] / pay[BASE_YEAR] - 1) * 100, 1),
            "prices_change": round((price[last] / price[BASE_YEAR] - 1) * 100, 1),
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
    # Six decimals: the page measures changes from any base year, and two would move the first decimal it shows.
    values = {n: [None if p not in v else round(v[p], 6) for p in periods] for n, v in lookup.items()}
    return {"base": BASE_YEAR, "period": period, "periods": periods, "values": values,
            "change": {n: round(v[period] - 100, 1) for n, v in lookup.items()}, "sources": sources, "retrieved_at": now}


def costs(now):
    series = price_indices()
    sources = {n: {"label_el": SOURCE[0], "url": SOURCE[1]} for n in COICOP}
    for name, ind_id in STORED.items():
        d = json.loads((core.ROOT / "data/processed" / f"{ind_id}.json").read_text(encoding="utf-8"))
        series[name] = [tuple(o) for o in d["derived"]["index_100"]["EL"]]
        sources[name] = {"label_el": d["source_label_el"], "url": d["source_url"]}
    sources["house_prices"]["label_el"] = "Τράπεζα της Ελλάδος, μέσω ΕΚΤ"  # only the Greek series is used here
    annual = by_year(series)
    return build(series, {n: sources[n] for n in ORDER}, now) | {"annual": annual, "full_time_pay": full_time_pay(annual)}


def country_codes():
    """{our code: Eurostat code} of the other EU countries in registry/countries.json."""
    doc = json.loads((core.ROOT / "registry/countries.json").read_text(encoding="utf-8"))
    return {c["code"]: c["eurostat_code"] for c in doc["countries"] if c["code"] not in AREAS}


def other_countries(name, by_geo, codes, stored):
    """{country: {year: value}} for the comparison with Greece. A country with a problem keeps its stored values and never stops the file."""
    out = {}
    for code, geo in codes.items():
        obs, old = by_geo.get(geo, []), stored.get(code, {})
        # A year that the source does not have stays missing; only the newest year is compared.
        issues = [i for i in check(obs, "A", 0, 100) if not i.startswith("gap")] or compare(list(old.items()), [o[:2] for o in obs])[0]
        if issues:
            log.warning("%s %s: %s", name, code, "; ".join(issues))
        if values := old if issues else {o[0]: o[1] for o in obs}:
            out[code] = values
    return out


def hardship(now):
    """Share of people in households with each difficulty, by survey year (EU-SILC)."""
    out, codes, path = {}, country_codes(), core.ROOT / "data/households/hardship.json"
    stored = json.loads(path.read_text(encoding="utf-8"))["indicators"] if path.exists() else {}
    for name, (dataset, params) in HARDSHIP.items():
        parsed = eurostat.parse(eurostat.fetch(dataset, {**params, "rskpovth": "TOTAL", "unit": "PC", "geo": [*AREAS.values(), *codes.values()]}))
        by_geo = {s["dims"]["geo"]: s["obs"] for s in parsed.values()}
        item = {"values": {}, "flags": {}}
        for area, geo in AREAS.items():
            if issues := check(by_geo.get(geo, []), "A", 0, 100):
                raise ValueError(f"{name} {area}: {'; '.join(issues)}")
            item["values"][area] = {o[0]: o[1] for o in by_geo[geo]}
            if flags := {o[0]: o[2] for o in by_geo[geo] if o[2]}:
                item["flags"][area] = flags
        item["countries"] = other_countries(name, by_geo, codes, stored.get(name, {}).get("countries", {}))
        item["source"] = {"label_el": "Eurostat, έρευνα εισοδήματος και συνθηκών διαβίωσης (EU-SILC)",
                          "url": f"https://ec.europa.eu/eurostat/databrowser/view/{dataset}/default/table?lang=en"}
        out[name] = item
    shared = set.intersection(*(set(i["values"][a]) for i in out.values() for a in ("EL", "EA")))
    return {"year": max(shared), "indicators": out, "retrieved_at": now}


def flat(name, doc):
    """{series: [(period, value)]} of a document, to compare it with the stored one."""
    if name == "costs":
        quarters = {n: [(p, v) for p, v in zip(doc["periods"], s) if v is not None] for n, s in doc["values"].items()}
        years = {**doc.get("annual", {}), "pay": doc.get("full_time_pay", {}).get("values", {})}
        return quarters | {f"{n} by year": list(s.items()) for n, s in years.items() if s}
    return {f"{n} {a}": list(v.items()) for n, i in doc["indicators"].items() for a, v in i["values"].items()}


def update():
    result = {"id": "households", "status": "ok", "issues": []}
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    for name, make in (("costs", costs), ("hardship", hardship)):  # one failing file does not stop the other
        path = core.ROOT / "data/households" / f"{name}.json"
        try:
            doc = make(now)
            old = flat(name, json.loads(path.read_text(encoding="utf-8"))) if path.exists() else {}
            new = flat(name, doc)
            issues = [f"{name} {n}: {p}" for n in new for p in compare(old.get(n, []), new[n])[0]]
            if not issues:
                core.write(path, json.dumps(doc, ensure_ascii=False, indent=1))
        except Exception as exc:
            log.exception("%s failed", name)
            issues = [f"{name}: {type(exc).__name__}: {exc}"]
        if issues:
            result["status"] = "failed"
            result["issues"] += issues
    return result
