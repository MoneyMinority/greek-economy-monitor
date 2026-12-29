"""Can official data warn of a Greek recession? Backtest, see README.md.

    python fetch.py      # download the inputs (not committed)
    python backtest.py   # print the results and write results.json
"""
import json
import math
import random
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "pipeline"))
from gem.dating import recessions  # noqa: E402

DATA = Path(__file__).parent / "cache"
JOINED = {"EL": 2001, "SI": 2007, "CY": 2008, "MT": 2008, "SK": 2009, "EE": 2011, "LV": 2014,
          "LT": 2015, "HR": 2023, "BG": 2026}
EURO_1999 = "AT BE DE ES FI FR IT LU NL PT".split()  # IE is left out everywhere, see README
T0, T1 = 1990 * 12, 2027 * 12  # month index: year * 12 + month - 1

# Publication lag in days after the end of the period: expected_publication_lag_days of the registry.
LAG = {"esi": 10, "cons": 10, "ici": 10, "ip": 48, "retail": 62, "permits": 115, "unemp": 35, "yield": 14,
       "loans": 30, "bls": 45, "emp": 80, "gdp": 70}


def load(name):
    return json.loads((DATA / f"{name}.json").read_text())


def m(period):
    if "Q" in period:
        return int(period[:4]) * 12 + int(period[6]) * 3 - 1  # last month of the quarter
    return int(period[:4]) * 12 + int(period[5:7]) - 1


def label(i):
    return f"{i // 12}-{i % 12 + 1:02d}"


def arr(obs):
    a = np.full(T1 - T0, np.nan)
    for o in obs:
        if T0 <= m(o[0]) < T1:
            a[m(o[0]) - T0] = o[1]
    return a


def lagged(a, n):
    out = np.full_like(a, np.nan)
    out[n:] = a[:-n] if n else a
    return out


def mean3(a):
    return (a + lagged(a, 1) + lagged(a, 2)) / 3


def known(a, name):
    """What a reader has at the end of a month: shift by the publication lag, rounded up."""
    return lagged(a, math.ceil(LAG[name] / 30))


def sahm(u):
    avg = mean3(u)
    low = np.full_like(avg, np.nan)
    for i in range(12, len(avg)):
        w = avg[i - 12:i]
        if not np.isnan(w).any():
            low[i] = w.min()
    return avg - low


def features(c, d):
    """Every indicator is signed so that a HIGHER value means MORE risk."""
    f = {}
    get = lambda n, k=c: arr(d[n][k]["obs"]) if k in d[n] else np.full(T1 - T0, np.nan)
    esi, cons, ici = (get("survey", f"{k}.{c}") for k in ("BS-ESI-I", "BS-CSMCI-BAL", "BS-ICI-BAL"))
    f["Economic sentiment, level"] = -known(esi, "esi")
    f["Economic sentiment, 12-month change"] = -known(esi - lagged(esi, 12), "esi")
    f["Consumer confidence, 12-month change"] = -known(cons - lagged(cons, 12), "cons")
    f["Industrial confidence, 12-month change"] = -known(ici - lagged(ici, 12), "ici")
    for n, t in (("ip", "Industrial production"), ("retail", "Retail sales volume"), ("permits", "Building permits")):
        a = mean3(get(n))
        f[f"{t}, 3-month avg yoy"] = -known((a / lagged(a, 12) - 1) * 100, n)
    f["Unemployment, Sahm rule gap"] = known(sahm(get("unemp")), "unemp")
    y, de, eur = get("y10"), get("y10", "DE"), arr(d["eur3m"][next(iter(d["eur3m"]))]["obs"])
    start = JOINED.get(c, 1999 if c in EURO_1999 else 9999) * 12 - T0
    slope, spread = eur - y, y - de
    slope[:max(0, min(start, len(slope)))] = np.nan  # before the euro the 3-month rate was national
    f["Yield curve, 3-month minus 10-year"] = known(slope, "yield")
    if c != "DE":
        f["Spread to Germany, 12-month change"] = known(spread - lagged(spread, 12), "yield")
    return f





def greek_only(d):
    g = {}
    one = lambda n: arr(next(iter(d[n].values()))["obs"])

    def fill(a):  # a quarterly value stays the latest known one until the next
        out = a.copy()
        for i in range(1, len(out)):
            if np.isnan(out[i]) and not np.isnan(a[max(0, i - 2):i + 1]).all():
                out[i] = out[i - 1]
        return out
    g["Bank loans to the private sector, annual rate"] = -known(one("loans"), "loans")
    bls = one("bls")
    g["Bank lending standards for firms (net tightening)"] = known(fill(bls), "bls")
    emp = arr(d["emp"]["EL"]["obs"])
    g["Employment, yoy"] = -known(fill((emp / lagged(emp, 12) - 1) * 100), "emp")
    return g


def states(obs, min_depth=0.0, skip_covid=False):
    """in_rec[t], starts[] from the final GDP data. The recession begins the month after the peak quarter."""
    per, y = [o[0] for o in obs], [o[1] for o in obs]
    rec = np.zeros(T1 - T0, bool)
    ok = np.zeros(T1 - T0, bool)
    ok[m(per[0]) - T0:m(per[-1]) - T0 + 1] = True
    starts = []
    for a, b, depth in recessions(per, y, min_depth):
        s, e = m(a) + 1 - T0, (m(b) if b else m(per[-1])) - T0
        rec[s:e + 1] = True
        if skip_covid and T0 + s <= 2020 * 12 + 5 <= T0 + e:
            ok[s - 12:e + 1] = False
        starts.append(s)
    return rec, ok, starts


def target(rec, ok, starts, h):
    """1 when a recession starts within h months, 0 otherwise. Months inside a recession are left out."""
    y = np.full(len(rec), np.nan)
    last = np.where(ok)[0].max()
    for t in np.where(ok & ~rec)[0]:
        hit = any(t < s <= t + h for s in starts)
        if hit or t + h <= last:
            y[t] = hit
    return y


def nowcast(rec, ok):
    return np.where(ok, rec.astype(float), np.nan)


def auc(x, y):
    k = ~np.isnan(x) & ~np.isnan(y)
    x, y = x[k], y[k]
    p, n = x[y == 1], x[y == 0]
    if len(p) == 0 or len(n) == 0:
        return None, len(p), len(n)
    order = np.sort(n)
    lo, hi = np.searchsorted(order, p, "left"), np.searchsorted(order, p, "right")
    return float(((lo + hi) / 2).mean() / len(n)), len(p), len(n)


def best_threshold(x, y):
    """Maximises hit rate minus false-alarm rate (Youden)."""
    k = ~np.isnan(x) & ~np.isnan(y)
    x, y = x[k], y[k]
    cand = np.quantile(x, np.linspace(0.02, 0.98, 97))
    P, N = (y == 1).sum(), (y == 0).sum()
    score = [((x >= c) & (y == 1)).sum() / P - ((x >= c) & (y == 0)).sum() / N for c in cand]
    i = int(np.argmax(score))
    return float(cand[i]), float(score[i])


def runs(on, gap=3):
    """Alarm episodes. Alarms at most `gap` months apart are one episode."""
    idx = np.where(on)[0]
    out = []
    for i in idx:
        if out and i - out[-1][1] <= gap:
            out[-1][1] = i
        else:
            out.append([i, i])
    return out


def greek_scorecard(x, thr, rec, ok, starts, h=12):
    on = np.where(np.isnan(x), False, x >= thr)
    avail = ~np.isnan(x) & ok
    detail = []
    for s in starts:
        if not avail[max(0, s - h):s].any():
            continue
        e = s
        while e < len(rec) and rec[e]:
            e += 1
        before = [i for i in range(max(0, s - h), s) if on[i]]
        after = [i for i in range(s, e) if on[i]]
        detail.append({"start": label(T0 + s), "months_on_in_12_before": len(before),
                       "first_signal_in_recession": label(T0 + after[0]) if after else None,
                       "delay_months": after[0] - s if after else None})
    # the last h months are still undecided: an alarm there is neither right nor wrong
    decided = np.arange(len(rec)) <= np.where(ok)[0].max() - h
    fa = [r for r in runs(on & avail & decided) if not any(rec[r[0]:r[1] + 1]) and
          not any(r[0] < s <= r[1] + h for s in starts)]
    calm = avail & decided & ~rec & np.array([not any(t < s <= t + h for s in starts) for t in range(len(rec))])
    return {"recessions": detail, "false_alarm_episodes": [[label(T0 + a), label(T0 + b)] for a, b in fa],
            "false_alarm_month_share": float((on & calm).sum() / calm.sum()) if calm.any() else None,
            "since": label(T0 + int(np.where(avail)[0].min()))}


def main():
    names = ["survey", "ip", "retail", "permits", "unemp", "y10", "eur3m", "gdp", "loans", "bls", "emp"]
    d = {n: load(n) for n in names}
    cs = [c for c in d["gdp"] if c not in ("IE", "EA20")]
    F = {c: features(c, d) for c in cs}
    FG = {**F["EL"], **greek_only(d)}
    R = {}
    for tag, kw in {"main": {}, "no_covid": {"skip_covid": True}, "depth1": {"min_depth": 1.0}}.items():
        S = {c: states(d["gdp"][c]["obs"], **kw) for c in cs}
        res = {}
        for name, x in FG.items():
            row = {}
            for key, tgt in (("lead12", lambda c: target(*S[c], 12)), ("lead6", lambda c: target(*S[c], 6)),
                             ("now", lambda c: nowcast(*S[c][:2]))):
                row[key + "_el"] = auc(x, tgt("EL"))
                if name in F["AT"] or name in F["FR"]:
                    oth = [c for c in cs if c != "EL" and name in F[c]]
                    X = np.concatenate([F[c][name] for c in oth]); Y = np.concatenate([tgt(c) for c in oth])
                    row[key + "_eu"] = auc(X, Y)
                    # threshold learned WITHOUT Greece, then applied to Greece
                    thr, j = best_threshold(X, Y)
                    row[key + "_thr"], row[key + "_youden_eu"] = thr, j
                    row[key + "_score"] = greek_scorecard(x, thr, *S["EL"])
            res[name] = row
        R[tag] = res
    R["greek_recessions"] = recessions([o[0] for o in d["gdp"]["EL"]["obs"]], [o[1] for o in d["gdp"]["EL"]["obs"]])
    R["n_recessions_eu"] = sum(len(states(d["gdp"][c]["obs"])[2]) for c in cs if c != "EL")
    Path(__file__).with_name("results.json").write_text(json.dumps(R, indent=1))
    f3 = lambda a: " -- " if a is None or a[0] is None else f"{a[0]:.2f}"
    print(R["greek_recessions"], R["n_recessions_eu"])
    for tag in ("main", "no_covid", "depth1"):
        print(f"\n== {tag}: AUC 0.5 = coin toss\n{'':52}lead12 EL/EU  lead6 EL/EU  now EL/EU")
        for n, r in R[tag].items():
            print(f"{n:52}" + "   ".join(f"{f3(r.get(k+'_el'))} {f3(r.get(k+'_eu'))}" for k in ("lead12", "lead6", "now")))
    for key in ("lead12", "now"):
        print("\nGreek scorecard, thresholds from other countries:", key)
        for n, r in R["main"].items():
            if key + "_score" in r:
                s = r[key + "_score"]
                print(f"{n:42} thr {r[key+'_thr']:.2f} J {r[key+'_youden_eu']:.2f} since {s['since']} | " + "; ".join(
                    f"{q['start']}: {q['months_on_in_12_before']}/12 before, delay {q['delay_months']}" for q in s["recessions"])
                    + f" | false {len(s['false_alarm_episodes'])}, {s['false_alarm_month_share']:.0%}")


if __name__ == "__main__":
    main()
