"""Data for the recession page: dates of past Greek recessions and the series that are not in the registry.

Writes data/recession/monitor.json. The page describes; it holds no threshold, signal or probability
(research/recession explains why). GDP, unemployment and the ECB rate come from
the stored indicators, so the page cannot disagree with theirs.
Called by gem.update after the indicators. A problem leaves the stored file alone.
"""
import json
import logging
from datetime import datetime, timezone

from . import update as core
from .dating import recessions
from .providers import ecb, eurostat
from .transform import pct_change, rolling_average
from .validate import check, compare, shift

STORED = {"gdp": "real_gdp", "unemployment": "unemployment_rate", "rate": "ecb_deposit_rate"}
EUROSTAT = "https://ec.europa.eu/eurostat/databrowser/view/{}/default/table?lang=en"
ECB = "https://data.ecb.europa.eu/data/datasets/{}/{}"
ECB_SERIES = {  # id: (flow, key, words that the official title must contain)
    "euro_yield_curve": ("YC", "B.U2.EUR.4F.G_N_A.SV_C_YM.SRS_10Y_3M", "AAA yield curve - spread between 10-year and 3-month"),
    "financial_stress": ("CLIFS", "M.GR._Z.4F.EC.CLIFS_CI.IDX", "Country Level Index of Financial Stress"),
    "lending_standards": ("BLS", "Q.GR.ALL.O.E.Z.B3.ST.S.FNET", "Credit standards-Overall-Enterprise"),
    "credit_growth": ("BSI", "M.GR.N.A.A20.A.I.U2.2200.Z01.A", "Annual growth rate"),
}
PROFITS = ("nasq_10_nf_tr", {"sector": "S11", "na_item": "B2A3G", "unit": "CP_MEUR", "direct": "PAID", "s_adj": "SCA"})
HOURS = ("lfsq_ewhan2", {"nace_r2": "C", "wstatus": "EMP", "worktime": "TOTAL", "age": "Y15-64", "sex": "T"})
# id: frequency, plausible range, decimals, calculated by us, source
SERIES = {
    "euro_yield_curve": ("M", (-5, 8), 2, True, "ΕΚΤ", ECB.format("YC", "YC." + ECB_SERIES["euro_yield_curve"][1])),
    "financial_stress": ("M", (0, 1), 2, False, "ΕΚΤ", ECB.format("CLIFS", "CLIFS." + ECB_SERIES["financial_stress"][1])),
    "lending_standards": ("Q", (-100, 100), 0, False, "ΕΚΤ", ECB.format("BLS", "BLS." + ECB_SERIES["lending_standards"][1])),
    "credit_growth": ("M", (-20, 45), 1, False, "ΕΚΤ", ECB.format("BSI", "BSI." + ECB_SERIES["credit_growth"][1])),
    "policy_rate_2y": ("M", (-6, 6), 2, True, "ΕΚΤ", ECB.format("FM", "FM.B.U2.EUR.4F.KR.DFR.LEV")),
    "unemployment_rise": ("M", (-5, 10), 1, True, "Eurostat", EUROSTAT.format("une_rt_m")),
    "factory_hours": ("Q", (30, 50), 1, False, "Eurostat", EUROSTAT.format(HOURS[0])),
    "profits": ("Q", (-60, 100), 1, True, "Eurostat", EUROSTAT.format(PROFITS[0])),
}
log = logging.getLogger("gem.recession")


def stored(ind_id, area="EL"):
    d = json.loads((core.ROOT / "data/processed" / f"{ind_id}.json").read_text(encoding="utf-8"))
    return [(o[0], o[1]) for o in d["series"][area]]


def from_ecb(name):
    """One ECB series. The title is checked, because a wrong key can still return plausible numbers."""
    flow, key, title = ECB_SERIES[name]
    parsed = ecb.parse(ecb.fetch(flow, key))
    if len(parsed) != 1:
        raise ValueError(f"{name}: expected one series, got {list(parsed)}")
    s = next(iter(parsed.values()))
    if title not in s["dims"]["TITLE"]:
        raise ValueError(f"{name}: unexpected title {s['dims']['TITLE']}")
    return [o[:2] for o in s["obs"]]


def from_eurostat(dataset, params):
    parsed = eurostat.parse(eurostat.fetch(dataset, {**params, "geo": "EL"}))
    if len(parsed) != 1:
        raise ValueError(f"{dataset}: expected one series, got {len(parsed)}")
    return [o[:2] for o in next(iter(parsed.values()))["obs"]]


def rise_from_low(rate):
    """3-month average minus the lowest 3-month average of the 12 months before it (the gap of the Sahm rule)."""
    avg = rolling_average(rate)
    v, out = dict(avg), []
    for p, x in avg:
        before = [v.get(shift(p, -k)) for k in range(1, 13)]
        if None not in before:
            out.append((p, x - min(before)))
    return out


def monthly(daily, today):
    """Average of the days of every finished month. The first month of the series may be incomplete, so it is left out."""
    months = {}
    for d, v in daily:
        months.setdefault(d[:7], []).append(v)
    return [(p, sum(v) / len(v)) for p, v in sorted(months.items()) if daily[0][0][:7] < p < today[:7]]


def month_ends(steps, last):
    """Level of a step series on the last day of every month, from the first full month to `last`."""
    out, p = [], shift(steps[0][0][:7], 1)
    while p <= last:
        out.append((p, [v for d, v in steps if d[:7] <= p][-1]))
        p = shift(p, 1)
    return out


def change_2y(steps, today):
    """Change of the rate over 24 months. Only finished months, because the rate can still change in this one."""
    s = month_ends(steps, shift(today[:7], -1))
    v = dict(s)
    return [(p, x - v[shift(p, -24)]) for p, x in s if shift(p, -24) in v]


def past(gdp):
    """[{from, to, depth_pct}]: first and last quarter of falling GDP, `to` is None while it has not turned."""
    found = recessions([p for p, _ in gdp], [v for _, v in gdp])
    return [{"from": shift(peak, 1), "to": trough, "depth_pct": round(depth, 1)} for peak, trough, depth in found]


def build(now):
    series = {
        "euro_yield_curve": monthly(from_ecb("euro_yield_curve"), now),
        **{n: from_ecb(n) for n in ("financial_stress", "lending_standards", "credit_growth")},
        "policy_rate_2y": change_2y(stored(STORED["rate"], "EA"), now),
        "unemployment_rise": rise_from_low(stored(STORED["unemployment"])),
        "factory_hours": from_eurostat(*HOURS),
        "profits": pct_change(from_eurostat(*PROFITS), 4),
    }
    out = {}
    for name, (freq, limits, decimals, computed, label, url) in SERIES.items():
        obs = [(p, round(v, 4)) for p, v in series[name]]
        if issues := check(obs, freq, *limits):
            raise ValueError(f"{name}: {'; '.join(issues)}")
        out[name] = {"frequency": freq, "period": obs[-1][0], "value": round(obs[-1][1], decimals), "decimals": decimals,
                     "computed": computed, "source": {"label_el": label, "url": url}, "series": obs}
    gdp = stored(STORED["gdp"])
    return {"recessions": past(gdp), "gdp_until": gdp[-1][0], "indicators": out, "retrieved_at": now}


def update():
    result = {"id": "recession", "status": "ok", "issues": []}
    path = core.ROOT / "data/recession/monitor.json"
    try:
        doc = build(datetime.now(timezone.utc).isoformat(timespec="seconds"))
        old = json.loads(path.read_text(encoding="utf-8"))["indicators"] if path.exists() else {}
        for n, item in doc["indicators"].items():
            result["issues"] += [f"{n}: {p}" for p in compare(old.get(n, {}).get("series", []), item["series"])[0]]
        if not result["issues"]:
            core.write(path, json.dumps(doc, ensure_ascii=False, separators=(",", ":")))
    except Exception as exc:
        log.exception("recession page failed")
        result["issues"].append(f"{type(exc).__name__}: {exc}")
    if result["issues"]:
        result["status"] = "failed"
    return result
