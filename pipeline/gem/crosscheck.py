"""Compare the stored data with an independent calculation or a second source.

Usage: python -m gem.crosscheck
Exit code 1 if a value differs by more than 0.1 after rounding to one decimal,
or if there is nothing to compare. A difference of 0.1 can come from rounding.

Not covered here: the Economic Sentiment Indicator (its source file changes name
every month) and Greek debt recomputed from GDP. See METHODOLOGY.md.
"""
import json
import sys
from concurrent.futures import ThreadPoolExecutor

from . import countries, households, recession
from .providers import ecb, eurostat
from .transform import pct_change
from .update import ROOT, load_registry
from .validate import shift


def stored(ind_id, view, area):
    d = json.loads((ROOT / "data/processed" / f"{ind_id}.json").read_text(encoding="utf-8"))
    if view == "original":
        s = d["series"].get(area) or d["series"][f"{area}.SCA"]
    else:
        s = d["derived"][view][area]
    return {o[0]: o[1] for o in s}


def from_eurostat(dataset, geo, **params):
    parsed = eurostat.parse(eurostat.fetch(dataset, {**params, "geo": geo}))
    if len(parsed) != 1:
        raise ValueError(f"{dataset} {geo}: expected one series, got {len(parsed)}")
    return {o[0]: o[1] for o in next(iter(parsed.values()))["obs"]}


def from_ecb(flow, key):
    parsed = ecb.parse(ecb.fetch(flow, key))
    return {o[0]: o[1] for o in next(iter(parsed.values()))["obs"]}


def published(ind_id, view, unit, adj):
    """Our growth rate against the rate Eurostat publishes."""
    r = json.loads((ROOT / "data/processed" / f"{ind_id}.json").read_text(encoding="utf-8"))["retrieval"]
    for area, geo in r["geo"].items():
        a = adj[area] if isinstance(adj, dict) else adj
        yield (f"{ind_id} {view} {area}", lambda area=area, geo=geo, a=a: (
            stored(ind_id, view, area), from_eurostat(r["dataset"], geo, **{**r["params"], "unit": unit, "s_adj": a})))


def inflation(ind_id, code):
    """Published annual rate against the rate recomputed from the price index."""
    for area, geo in (("EL", "EL"), ("EA", "EA")):
        yield (f"{ind_id} from index {area}", lambda area=area, geo=geo: (stored(ind_id, "original", area), dict(
            pct_change(sorted(from_eurostat("prc_hicp_minr", geo, coicop18=code, unit="I25").items()), 12))))


def second_source(ind_id, area, flow, key):
    yield f"{ind_id} {area} against ECB", lambda: (stored(ind_id, "original", area), from_ecb(flow, key))


def permits():
    for area, geo in (("EL", "EL"), ("EA", "EA21")):
        yield (f"building_permits monthly change {area}", lambda area=area, geo=geo: (
            dict(pct_change(sorted(stored("building_permits", "original", area).items()), 1)),
            from_eurostat("sts_cobp_m", geo, indic_bt="BPRM_DW", cpa2_1="CPA_F41001_X_410014", unit="PCH_PRE", s_adj="SCA")))


def gdp_per_capita():
    """The short table that Eurostat publishes for the same index. It must be the same number."""
    yield "gdp_per_capita_pps EL against tec00114", lambda: (
        stored("gdp_per_capita_pps", "original", "EL"), from_eurostat("tec00114", "EL", indic_ppp="VI_PPS_EU27_2020_HAB", ppp_cat18="GDP"))


def living_standards():
    def consumption():
        """Volume index recalculated from real expenditure per head, which is published without the index. Whole numbers only."""
        el, eu = (from_eurostat("prc_ppp_ind_1", g, indic_ppp="EXP_PPS_EU27_2020_HAB", ppp_cat18="A01") for g in ("EL", "EU27_2020"))
        ours = stored("actual_individual_consumption", "original", "EL")
        out = {}
        for p in set(el) & set(eu):  # expenditure is rounded to 100, the index to 1: what that can explain is no difference
            low, high = ((el[p] - 50) / (eu[p] + 50) * 100 - 0.5, (el[p] + 50) / (eu[p] - 50) * 100 + 0.5)
            out[p] = ours[p] if low <= ours.get(p, 0) <= high else el[p] / eu[p] * 100
        return ours, out
    yield "actual_individual_consumption EL from real expenditure", consumption
    for area, geo in (("EL", "EL"), ("EA", "EA21")):
        # The same median from the table by type of household, calculated separately. Thousands: the two differ by a few euros.
        yield f"median_income {area} against ilc_di04", lambda area=area, geo=geo: tuple(
            {p: v / 1000 for p, v in s.items()} for s in (stored("median_income", "original", area), from_eurostat("ilc_di04", geo, statinfo="MED_EI", hhcomp="TOTAL", unit="EUR")))
        yield f"income_inequality {area} against tessi190", lambda area=area, geo=geo: (
            stored("income_inequality", "original", area), from_eurostat("tessi190", geo, statinfo="GINI_HND", age="TOTAL"))
        yield f"poverty_risk {area} against tepsr_lm410", lambda area=area, geo=geo: (
            stored("poverty_risk", "original", area), from_eurostat("tepsr_lm410", geo, sex="T", age="TOTAL", unit="PC"))


def confidence():
    for area, geo in (("EL", "EL"), ("EA", "EA21")):
        yield (f"consumer_confidence {area} second dataset", lambda area=area, geo=geo: (
            stored("consumer_confidence", "original", area),
            from_eurostat("ei_bssi_m_r2", geo, indic="BS-CSMCI-BAL", s_adj="SA")))


def deposit_rate():
    def run():
        steps, daily = sorted(stored("ecb_deposit_rate", "original", "EA").items()), from_ecb("FM", "D.U2.EUR.4F.KR.DFR.LEV")
        ours, i, now = {}, 0, None
        for day in sorted(daily):
            while i < len(steps) and steps[i][0] <= day:
                now, i = steps[i][1], i + 1
            ours[day] = now
        return ours, daily
    yield "ecb_deposit_rate steps against daily series", run


def other_countries(ind_id, unit, adj):
    """Yoy of every other EU country against the rate Eurostat publishes."""
    def run():
        path = ROOT / "data/processed/countries" / f"{ind_id}.json"
        columns, doc = countries.load(path)
        r = json.loads((ROOT / "data/processed" / f"{ind_id}.json").read_text(encoding="utf-8"))["retrieval"]
        geo = {c: "EU27_2020" if c == "EU27" else c for c in columns}
        own = next(i for i in load_registry() if i["id"] == ind_id)["countries"].get("retrieval", {})
        r = {**r, **own}
        extra = {"unit": unit, "s_adj": adj} if adj else {"unit": unit}
        parsed = eurostat.parse(eurostat.fetch(r["dataset"], {**r["params"], **extra, "geo": list(geo.values())}))
        theirs = {}
        for c, g in geo.items():
            used = doc["countries"][c]["seasonal_adjustment"]
            want = None if not adj else used if used in adj else adj[0]
            for s in parsed.values():
                if s["dims"]["geo"] == g and s["dims"].get("s_adj") == want:
                    theirs |= {(c, o[0]): o[1] for o in s["obs"]}
        return {(c, p): v for c, views in columns.items() for p, v in views["yoy_pct"]}, theirs
    yield f"{ind_id} yoy_pct other countries", run


def wages_other_countries():
    """Eurostat rounds the wage index to one decimal and calculates its rates before rounding.

    Where the index was very low (Romania in 2000: about 5) that alone moves a growth rate
    by more than 0.1. Differences that this rounding can explain are taken out; the rest must pass.
    """
    name, compare_all = next(other_countries("wages", "PCH_SM", ["CA"]))

    def run():
        ours, theirs = compare_all()
        r = next(i for i in load_registry() if i["id"] == "wages")["retrieval"]
        parsed = eurostat.parse(eurostat.fetch(r["dataset"], {**r["params"], "s_adj": "CA"}))
        index = {(s["dims"]["geo"][:4], o[0]): o[1] for s in parsed.values() for o in s["obs"] if s["dims"]["geo"] != "EU27_2007"}
        for key in set(ours) & set(theirs):
            code, p = key
            base = index[code, shift(p, -4)]
            rounding = 100 * (index[code, p] + 0.05) / (base - 0.05) - 100 * index[code, p] / base
            if abs(ours[key] - theirs[key]) <= rounding + 0.05:
                theirs[key] = ours[key]
        return ours, theirs
    yield name, run


def house_prices():
    yield "house_prices yoy_pct EA", lambda: (
        stored("house_prices", "yoy_pct", "EA"), from_eurostat("prc_hpi_q", "EA21", purchase="TOTAL", unit="RCH_A"))
    # The ECB's own compilation of the Greek index. It joins the same Bank of Greece data to an older source.
    yield from second_source("house_prices", "EL", "RESR", "Q.GR._T.N.RTF.TVAL.4F0.TB.N.IX")


def tourism():
    """Residents plus non-residents, and the three kinds of accommodation, must give the published total."""
    def total(split):
        def run():
            parts = [from_eurostat("tour_occ_nim", "EL", **{"c_resid": "TOTAL", "nace_r2": "I551-I553", "unit": "NR", **p}) for p in split]
            periods = set.intersection(*map(set, parts))
            # Both sides in thousands: a gap of a few nights is rounding.
            ours = stored("tourism_nights", "original", "EL")
            return {p: ours[p] / 1000 for p in periods if p in ours}, {p: sum(x[p] for x in parts) / 1000 for p in periods}
        return run
    yield "tourism_nights residents + non-residents", total([{"c_resid": "DOM"}, {"c_resid": "FOR"}])
    yield "tourism_nights by type of accommodation", total([{"nace_r2": n} for n in ("I551", "I552", "I553")])


def household_accounts():
    def saving():
        k = dict(s_adj="SCA", sector="S14_S15", unit="CP_MNAC")
        b8, b6 = (from_eurostat("nasq_10_nf_tr", "EL", na_item=i, direct="PAID", **k) for i in ("B8G", "B6G"))
        paid, received = (from_eurostat("nasq_10_nf_tr", "EL", na_item="D8", direct=d, **k) for d in ("PAID", "RECV"))
        return (stored("household_saving_rate", "original", "EL"),
                {p: b8[p] / (b6[p] + received[p] - paid[p]) * 100 for p in b8 if p in b6 and p in paid and p in received})
    yield "household_saving_rate EL from saving and income", saving
    for area, geo in (("EL", "EL"), ("EA", "EA21")):
        yield f"real_income quarterly change {area}", lambda area=area, geo=geo: (
            stored("real_income", "qoq_pct", area), from_eurostat("nasq_10_ki", geo, na_item="B6G_R_HAB_GR", s_adj="SCA", sector="S14_S15"))


def current_account():
    def annual():
        """Fourth quarter against the annual ratio that Eurostat publishes, for every country that has one."""
        columns, _ = countries.load(ROOT / "data/processed/countries/current_account.json")
        ours = {("EL", p): v for p, v in stored("current_account", "original", "EL").items()}
        ours |= {(c, p): v for c, views in columns.items() for p, v in views["original"]}
        parsed = eurostat.parse(eurostat.fetch("tipsbp20", {"unit": "PC_GDP", "partner": "WRL_REST"}))
        return ({k: v for k, v in ours.items() if k[1].endswith("Q4")},
                {(s["dims"]["geo"], f"{o[0]}-Q4"): o[1] for s in parsed.values() for o in s["obs"]})
    yield "current_account fourth quarters against annual data, all countries", annual
    yield from second_source("current_account", "EA", "BPS", "Q.N_C4.I10.W1.S1.S1.T.B.CA._Z._Z._Z.EUR_R_B1GQ._T._X.N.ALL")


def spread():
    for area, code in (("EL", "GR"), ("EA", "U2")):
        def run(area=area, code=code):
            a, b = (from_ecb("IRS", f"M.{c}.L.L40.CI.0000.EUR.N.Z") for c in (code, "DE"))
            return stored("bond_spread", "original", area), {p: a[p] - b[p] for p in a if p in b}
        yield f"bond_spread {area} against ECB", run


def household_costs():
    """The stored quarterly price indices against the same calculation on Eurostat's older index (2015 = 100)."""
    def run():
        d = json.loads((ROOT / "data/households/costs.json").read_text(encoding="utf-8"))
        ours = {(n, p): v for n in households.COICOP for p, v in zip(d["periods"], d["values"][n])}
        return ours, {(n, p): v for n, s in households.price_indices("I15").items() for p, v in s}
    yield "households price indices from the 2015 base", run


def recession_page():
    def rise():
        d = json.loads((ROOT / "data/recession/monitor.json").read_text(encoding="utf-8"))
        ours = {o[0]: o[1] for o in d["indicators"]["unemployment_rise"]["series"]}
        return ours, dict(recession.rise_from_low(sorted(from_ecb("LFSI", "M.GR.S.UNEHRT.TOTAL0.15_74.T").items())))
    yield "recession page: rise of unemployment from the ECB series", rise


CHECKS = [
    *recession_page(),
    *published("real_gdp", "yoy_pct", "CLV_PCH_SM", "SCA"), *published("real_gdp", "qoq_pct", "CLV_PCH_PRE", "SCA"),
    *published("industrial_production", "yoy_pct", "PCH_SM", "CA"), *published("industrial_production", "mom_pct", "PCH_PRE", "SCA"),
    *published("retail_sales_volume", "yoy_pct", "PCH_SM", "CA"), *published("retail_sales_volume", "mom_pct", "PCH_PRE", "SCA"),
    *published("employment", "yoy_pct", "PCH_SM_PER", {"EL": "SA", "EA": "SCA"}),
    *published("employment", "qoq_pct", "PCH_PRE_PER", {"EL": "SA", "EA": "SCA"}),
    *inflation("hicp_inflation", "TOTAL"), *inflation("core_hicp_inflation", "TOT_X_NRG_FOOD"), *inflation("food_inflation", "CP01"),
    *published("wages", "yoy_pct", "PCH_SM", "CA"), *published("wages", "qoq_pct", "PCH_PRE", "SCA"), *house_prices(), *tourism(),
    *wages_other_countries(), *other_countries("house_prices", "RCH_A", None),
    *household_costs(), *household_accounts(), *current_account(), *spread(),
    *permits(), *gdp_per_capita(), *living_standards(), *confidence(), *deposit_rate(),
    *second_source("unemployment_rate", "EL", "LFSI", "M.GR.S.UNEHRT.TOTAL0.15_74.T"),
    *second_source("youth_unemployment_rate", "EL", "LFSI", "M.GR.S.UNEHRT.TOTAL0.15_24.T"),
    *second_source("youth_unemployment_rate", "EA", "LFSI", "M.I10.S.UNEHRT.TOTAL0.15_24.T"),
    *second_source("greek_10y_yield", "EL", "IRS", "M.GR.L.L40.CI.0000.EUR.N.Z"),
    *second_source("greek_10y_yield", "EA", "IRS", "M.U2.L.L40.CI.0000.EUR.N.Z"),
    *second_source("government_debt", "EL", "GFS", "Q.N.GR.W0.S13.S1.C.L.LE.GD.T._Z.XDC_R_B1GQ_CY._T.F.V.N._T"),
    *other_countries("real_gdp", "CLV_PCH_SM", ["SCA"]), *other_countries("industrial_production", "PCH_SM", ["CA"]),
    *other_countries("retail_sales_volume", "PCH_SM", ["CA"]), *other_countries("employment", "PCH_SM_PER", ["SCA", "SA"]),
]


def run(check):
    name, get = check
    try:
        ours, theirs = get()
    except Exception as exc:
        return True, f"{name}: {type(exc).__name__}: {exc}"
    common = sorted(set(ours) & set(theirs))
    diffs = [(round(abs(round(ours[p], 1) - round(theirs[p], 1)), 1), p) for p in common]
    worst = max(diffs, default=(None, None))
    beyond = sum(x > 0.1 for x, _ in diffs)
    return (not diffs or beyond > 0), (f"{name}: {len(common)} of {len(ours)} values compared, "
                                       f"{sum(x > 0 for x, _ in diffs)} differ, {beyond} by more than 0.1, largest {worst}")


def main():
    with ThreadPoolExecutor(5) as pool:
        results = list(pool.map(run, CHECKS))
    for failed, text in results:
        print("FAIL" if failed else "ok  ", text)
    return 1 if any(f for f, _ in results) else 0


if __name__ == "__main__":
    sys.exit(main())
