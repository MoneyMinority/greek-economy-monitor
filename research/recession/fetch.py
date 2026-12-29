"""Download the inputs of the backtest into cache/ (about 10 MB, not committed)."""
import concurrent.futures as cf
import json
import sys
from pathlib import Path

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parents[1] / "pipeline"))
from gem.providers import ecb, eurostat  # noqa: E402

EU = "AT BE BG CY CZ DE DK EE EL ES FI FR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK".split()
IP = dict(nace_r2="B-D", unit="I21", geo=EU)
EUROSTAT = {
    "gdp": ("namq_10_gdp", dict(na_item="B1GQ", unit="CLV20_MEUR", s_adj="SCA", geo=EU + ["EA20"])),
    "ip": ("sts_inpr_m", dict(s_adj="SCA", **IP)),
    "ip_nsa": ("sts_inpr_m", dict(s_adj="CA", **IP)),
    "retail": ("sts_trtu_m", dict(indic_bt="VOL_SLS", nace_r2="G47", unit="I21", s_adj="SCA", geo=EU)),
    "permits": ("sts_cobp_m", dict(indic_bt="BPRM_DW", cpa2_1="CPA_F41001_X_410014", unit="I21", s_adj="SCA", geo=EU)),
    "unemp": ("une_rt_m", dict(age="TOTAL", unit="PC_ACT", sex="T", s_adj="SA", geo=EU)),
    "survey": ("ei_bssi_m_r2", dict(s_adj="SA", geo=EU)),
    "y10": ("irt_lt_mcby_m", dict(int_rt="MCBY", geo=EU)),
    "emp": ("namq_10_pe", dict(na_item="EMP_DC", unit="THS_PER", s_adj="SA", geo=EU)),
    # vintages: what was published at the time
    "ipv": ("ei_is_m_vtg", dict(geo="EL")),
    "unv": ("ei_lm_m_vtg", dict(geo="EL")),
    "unvf": ("ei_lm_m_vtgfix", dict(geo="EL")),
}
ECB = {
    "loans": ("BSI", "M.GR.N.A.A20.A.I.U2.2200.Z01.A"),
    "bls": ("BLS", "Q.GR.ALL.BC.E.Z.B3.ST.S.FNET"),
    "eur3m": ("FM", "M.U2.EUR.RT.MM.EURIBOR3MD_.HSTA"),
}


def ip_vintages(year):
    """The full table is over the API limit, so it is read one observation year at a time."""
    r = eurostat.parse(eurostat.fetch("ei_is_m_vtgfix", dict(
        geo="EL", s_adj="CA", unit="RT12", sinceTimePeriod=f"{year}-01", untilTimePeriod=f"{year}-12")))
    return {k: s["obs"] for k, s in r.items()}


def get(name):
    parsed = (eurostat.parse(eurostat.fetch(*EUROSTAT[name])) if name in EUROSTAT
              else ecb.parse(ecb.fetch(*ECB[name])))
    (HERE / "cache" / f"{name}.json").write_text(json.dumps(parsed))
    return name


if __name__ == "__main__":
    (HERE / "cache").mkdir(exist_ok=True)
    with cf.ThreadPoolExecutor(4) as pool:
        for n in pool.map(get, [*EUROSTAT, *ECB]):
            print("ok", n)
        merged = {}
        for part in pool.map(ip_vintages, range(2000, 2021)):
            for k, obs in part.items():
                merged.setdefault(k, []).extend(obs)
    (HERE / "cache" / "ip_rt12_fix.json").write_text(json.dumps(merged))
