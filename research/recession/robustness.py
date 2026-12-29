"""Robustness: chance, the 2005 permit rush, combinations, one wave left out, real-time vintages, today."""
import json
import numpy as np
from backtest import *  # noqa: F403

names = ["survey", "ip", "retail", "permits", "unemp", "y10", "eur3m", "gdp", "loans", "bls", "emp"]
d = {n: load(n) for n in names}
cs = [c for c in d["gdp"] if c not in ("IE", "EA20")]
F = {c: features(c, d) for c in cs}
FG = {**F["EL"], **greek_only(d)}
S = {c: states(d["gdp"][c]["obs"]) for c in cs}
f = lambda a: "--" if a is None else f"{a:.2f}"

print("1. Chance. Share of circular time shifts of the indicator that do at least as well in Greece")
for n, x in FG.items():
    out = []
    for tgt in (target(*S["EL"], 12), nowcast(*S["EL"][:2])):
        k = np.where(~np.isnan(x))[0]; lo, hi = k[0], k[-1] + 1
        seg, y = x[lo:hi], tgt[lo:hi]
        a = auc(seg, y)[0]
        z = [auc(np.roll(seg, s), y)[0] for s in range(6, len(seg) - 6)]
        out.append((a, np.mean([v >= a for v in z])))
    print(f"  {n:50} lead12 {out[0][0]:.2f} p={out[0][1]:.2f}   now {out[1][0]:.2f} p={out[1][1]:.2f}")

print("2. Other EU countries, leaving out one wave of recessions at a time (lead12 AUC)")
waves = {"none": (0, 0), "2007-09": (2006, 2010), "2010-14": (2010, 2015), "2019-20": (2018, 2021), "2021-24": (2021, 2025)}
for n in F["FR"]:
    row = []
    for w, (a, b) in waves.items():
        X, Y = [], []
        for c in cs:
            if c == "EL" or n not in F[c]: continue
            y = target(*S[c], 12).copy()
            if b: y[a * 12 - T0:b * 12 - T0] = np.nan
            X.append(F[c][n]); Y.append(y)
        row.append(f"{w} {f(auc(np.concatenate(X), np.concatenate(Y))[0])}")
    print(f"  {n:42}", "  ".join(row))

print("3. Permits around the 2005 rush, yoy of the 3-month average (own month, no lag)")
p = arr(d["permits"]["EL"]["obs"]); a3 = mean3(p); yy = (a3 / lagged(a3, 12) - 1) * 100
print("  ", " ".join(f"{label(i+T0)}:{yy[i]:.0f}" for i in range(2005*12-T0, 2008*12+6-T0, 2)))
print("   raw index", " ".join(f"{label(i+T0)}:{p[i]:.0f}" for i in range(2005*12+8-T0, 2006*12+4-T0)))
x = FG["Building permits, 3-month avg yoy"].copy()
x[2006*12+2-T0:2007*12+7-T0] = np.nan
for t, nm in ((target(*S["EL"], 12), "lead12"),):
    print("   AUC without the months whose yoy uses the rush:", auc(x, t))

print("4. Combination: logit trained on the other countries only")
core = ["Economic sentiment, level", "Economic sentiment, 12-month change", "Industrial production, 3-month avg yoy",
        "Retail sales volume, 3-month avg yoy", "Unemployment, Sahm rule gap", "Spread to Germany, 12-month change"]
def fit(X, y, lam=1.0):
    mu, sd = X.mean(0), X.std(0); Z = np.c_[np.ones(len(X)), (X - mu) / sd]; w = np.zeros(Z.shape[1])
    P = np.eye(len(w)) * lam; P[0, 0] = 0
    for _ in range(30):
        q = 1 / (1 + np.exp(-Z @ w)); g = Z.T @ (y - q) - P @ w
        w += np.linalg.solve((Z * (q * (1 - q))[:, None]).T @ Z + P, g)
    return lambda X: 1 / (1 + np.exp(-(np.c_[np.ones(len(X)), (X - mu) / sd] @ w)))
combo = {}
for nm, tg in (("lead12", lambda c: target(*S[c], 12)), ("now", lambda c: nowcast(*S[c][:2]))):
    X = []; Y = []
    for c in cs:
        if c in ("EL", "DE"): continue
        A = np.column_stack([F[c][n] for n in core]); y = tg(c); k = ~np.isnan(A).any(1) & ~np.isnan(y)
        X.append(A[k]); Y.append(y[k])
    X, Y = np.concatenate(X), np.concatenate(Y); mdl = fit(X, Y)
    A = np.column_stack([F["EL"][n] for n in core]); k = ~np.isnan(A).any(1)
    pr = np.full(len(A), np.nan); pr[k] = mdl(A[k]); y = tg("EL"); combo[nm] = pr
    u = k & ~np.isnan(y); base = Y.mean()
    print(f"  {nm}: AUC other countries (in sample) {auc(mdl(X), Y)[0]:.2f}, Greece {f(auc(pr, y)[0])}, Brier Greece {np.mean((pr[u]-y[u])**2):.3f} vs constant {np.mean((base-y[u])**2):.3f}")
    thr, j = best_threshold(mdl(X), Y); sc = greek_scorecard(pr, thr, *S["EL"])
    print("   ", [(q["start"], q["months_on_in_12_before"], q["delay_months"]) for q in sc["recessions"]], sc["false_alarm_episodes"], f"{sc['false_alarm_month_share']:.0%}")
    print("    latest", label(T0 + np.where(k)[0].max()), f"{pr[k][-1]:.2f}", "threshold", f"{thr:.2f}")

print("5. Real time: first published yoy of Greek industrial production against today's figure")
vt = json.loads((DATA / "ip_rt12_fix.json").read_text())
vt.update({k.split(".")[0]: v["obs"] for k, v in load("ipv").items() if "CA.RT12" in k and ".SCA." not in k})
first = {}
for k in sorted(vt):
    for o in vt[k]:
        first.setdefault(o[0], (k, o[1]))
now = arr(d["ip_nsa"]["EL"]["obs"]) if "ip_nsa" in d else arr(load("ip_nsa")["EL"]["obs"])
nowyoy = (now / lagged(now, 12) - 1) * 100
rows = [(o, v, nowyoy[m(o) - T0]) for o, (k, v) in sorted(first.items()) if (m(o) - (int(k[:4])*12+int(k[5:7])-1)) >= -4 and not np.isnan(nowyoy[m(o) - T0])]
diff = np.array([a - b for _, a, b in rows])
print(f"   n={len(rows)} {rows[0][0]}..{rows[-1][0]} mean abs revision {np.abs(diff).mean():.1f} pp, max {np.abs(diff).max():.1f}, opposite sign {np.mean([a*b<0 for _,a,b in rows]):.0%}")
print("5b. Unemployment: Sahm gap in each vintage against the final data")
uv = {}
for n in ("unvf", "unv"):
    for k, v in load(n).items():
        if k.startswith("PC_ACT."): uv[k[7:]] = v["obs"]
for a, b in ((2007, 2010), (2014, 2016), (2019, 2021)):
    hit = None
    for k in sorted(uv):
        if a <= int(k[:4]) <= b:
            g = sahm(arr(uv[k])); g = g[~np.isnan(g)]
            if len(g) and g[-1] >= 0.5: hit = (k, uv[k][-1][0], round(g[-1], 2)); break
    print("   first vintage with a gap of 0.5 or more in", a, b, ":", hit)
fin = known(sahm(arr(d["unemp"]["EL"]["obs"])), "unemp"); r = S["EL"][0]
print("   final data, US threshold 0.5, alarm episodes:", [(label(T0+a), label(T0+b), 'in recession' if r[a:b+1].any() else 'FALSE') for a, b in runs(np.nan_to_num(fin, nan=-9) >= 0.5)])
print("6. Inverted curve (<0) in Greece:", [(label(T0+a), label(T0+b)) for a, b in runs(np.nan_to_num(FG["Yield curve, 3-month minus 10-year"], nan=-9) > 0)])
