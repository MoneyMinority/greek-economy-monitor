"""Other EU countries, for comparison with Greece. Called by gem.update.

One file per indicator: data/processed/countries/<id>.json. Values are the same
transformations as for Greece, aligned to one list of periods. A country that
fails validation keeps its stored values; the others are still updated.
"""
import json
import logging
from datetime import datetime, timezone

from . import update as core
from .providers import eurostat
from .transform import derive
from .validate import check, compare, ordinal, shift

START = "2000"
PCT_RANGE = (-95, 400)  # growth rates; wide on purpose, small economies move a lot
log = logging.getLogger("gem.countries")


def period_el(p):
    freq, _ = ordinal(p)
    if freq == "A":
        return p
    return f"{'αβγδ'[int(p[6]) - 1]}΄ τρίμηνο {p[:4]}" if freq == "Q" else f"{p[5:]}/{p[:4]}"


def adjustments(ind):
    """Accepted seasonal adjustments, best first. None if the dataset has no such dimension."""
    if pref := ind["countries"].get("s_adj_preference"):
        return pref
    adj = ind["retrieval"]["params"].get("s_adj")
    return adj if isinstance(adj, list) or adj is None else [adj]


def country_series(ind, parsed, geo):
    """({series name: obs}, adjustment used) in the form that transform.derive expects."""
    found = {s["dims"].get("s_adj"): s["obs"] for s in parsed.values() if s["dims"]["geo"] == geo}
    if isinstance(ind["retrieval"]["params"].get("s_adj"), list):  # levels and yoy need different adjustments
        need = adjustments(ind)
        return ({f"X.{a}": found[a] for a in need}, "+".join(need)) if all(a in found for a in need) else ({}, None)
    for a in adjustments(ind) or [None]:
        if a in found:
            return {"X": found[a]}, a
    return {}, None


def spans_el(periods):
    """"01/2015 έως 12/2015, 03/2018": consecutive periods as one span."""
    runs = []
    for p in periods:
        if runs and shift(runs[-1][1], 1) == p:
            runs[-1][1] = p
        else:
            runs.append([p, p])
    return ", ".join(period_el(a) + (f" έως {period_el(b)}" if a != b else "") for a, b in runs)


def notes_for(ind, code, series, headline, adjustment, newest):
    notes = [n] if (n := ind["countries"].get("notes_el", {}).get(code)) else []
    obs = next(iter(series.values()))
    start = ind["countries"].get("start", START)
    recent = [o for o in obs if o[0] >= start]
    breaks = [o[0] for o in recent if "b" in o[2]]
    if breaks:
        notes.append(f"Διακοπή συγκρισιμότητας: {spans_el(breaks)}.")
    if other := [o[0] for o in recent if "d" in o[2]]:
        span = period_el(other[0]) + (f" έως {period_el(other[-1])}" if len(other) > 1 else "")
        notes.append(f"Διαφορετικός ορισμός κατά την Eurostat: {span}.")
    gaps = [(shift(x[0], 1), shift(y[0], -1)) for x, y in zip(recent, recent[1:]) if shift(x[0], 1) != y[0]]
    if gaps:
        spans = [period_el(a) + (f" έως {period_el(b)}" if a != b else "") for a, b in gaps]
        notes.append(f"Δεν υπάρχουν στοιχεία: {', '.join(spans)}.")
    if adjustment == "SA" and "SCA" in (adjustments(ind) or []):
        notes.append("Εποχική διόρθωση χωρίς ημερολογιακή.")
    if headline[0][0][:4] > str(int(start) + 5):
        notes.append(f"Στοιχεία από {period_el(headline[0][0])}.")
    if ordinal(newest)[1] - ordinal(obs[-1][0])[1] > 3:
        notes.append(f"Τα στοιχεία σταματούν: {period_el(obs[-1][0])}.")
    return notes


def validate(ind, series, views, old):
    issues = []
    for obs in series.values():
        issues += [i for i in check(obs, ind["frequency"]) if not i.startswith("gap")]  # gaps are stored as null
    for view, values in views.items():
        if not values:
            continue
        cfg = ind["countries"]
        lo, hi = cfg["plausible_range"] if view == "original" else (0, 5000) if view == "index_100" else cfg.get("pct_range", PCT_RANGE)
        bad = [p for p, v in values if not lo <= v <= hi]
        if bad:
            issues.append(f"{view} outside {lo}..{hi} in {', '.join(bad[:3])}")
        issues += [f"{view}: {x}" for x in compare(old.get(view, []), values)[0]]
    if not views[ind["countries"]["views"][0]]:
        issues.append("no headline values")
    return issues


def load(path):
    """Stored file as ({code: {view: [(period, value)]}}, whole document)."""
    if not path.exists():
        return {}, {}
    d = json.loads(path.read_text(encoding="utf-8"))
    out = {}
    for view, by_code in d["values"].items():
        for code, column in by_code.items():
            out.setdefault(code, {})[view] = [(p, v) for p, v in zip(d["periods"], column) if v is not None]
    return out, d


def comparison(ind, columns):
    """Headline of every country for one period, so that all bars show the same month.

    It is the newest Greek period, or an earlier one if most countries have not published it yet.
    """
    path = core.ROOT / "data/processed" / f"{ind['id']}.json"
    if not path.exists():
        return None
    d = json.loads(path.read_text(encoding="utf-8"))
    view = ind["headline"]
    own = {a: dict((o[0], o[1]) for o in (d["series"][a] if view == "original" else d["derived"][view][a])) for a in ind["retrieval"]["geo"]}
    by_area = own | {c: dict(v.get(view, [])) for c, v in columns.items()}
    period = next((p for p in sorted(own["EL"], reverse=True) if sum(p in v for v in by_area.values()) * 2 >= len(by_area)), max(own["EL"]))
    values = {c: v.get(period) for c, v in by_area.items()}
    return {"view": view, "period": period,
            "values": {c: round(v, ind["decimals"]) for c, v in sorted(values.items()) if v is not None},
            "missing": sorted(c for c, v in values.items() if v is None)}


def update(ind):
    result = {"id": ind["id"], "status": "failed", "stored": 0, "kept": [], "unavailable": [], "issues": []}
    try:
        _update(ind, result)
    except Exception as exc:  # stored files stay as they are
        log.exception("%s failed", ind["id"])
        result["issues"].append(f"countries: {type(exc).__name__}: {exc}")
    return result


def _update(ind, result):
    path = core.ROOT / "data/processed/countries" / f"{ind['id']}.json"
    registry = json.loads((core.ROOT / "registry/countries.json").read_text(encoding="utf-8"))["countries"]
    others = [c for c in registry if c["code"] != "EL"]
    cfg = ind["countries"]
    own_ind = ind
    ind = {**ind, "retrieval": {**ind["retrieval"], **cfg.get("retrieval", {})}}  # another source than for Greece
    r = ind["retrieval"]
    params = {**r["params"], "geo": [c["eurostat_code"] for c in others]}
    if adjustments(ind):
        params["s_adj"] = adjustments(ind)
    parsed = eurostat.parse(eurostat.fetch(r["dataset"], params))
    if "combine" in r:  # the same calculation as for Greece
        codes = [c["eurostat_code"] for c in others]
        other, _, _ = core.second_input(r, codes)
        parsed = {k: {**s, "obs": x} for k, s in parsed.items()
                  if s["dims"]["geo"] != r["combine"].get("reference") and (x := core.combine(r, s["obs"], other, s["dims"]["geo"]))}
    newest = max(s["obs"][-1][0] for s in parsed.values())
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    stored, old_doc = load(path)
    columns, meta = {}, {}
    probe = {**ind, "retrieval": {"geo": {"X": "X"}}, "transformations": cfg["views"]}
    for c in others:
        code = c["code"]
        series, adjustment = country_series(ind, parsed, c["eurostat_code"])
        if series:
            derived = derive(probe, series)
            views = {v: [o for o in (derived[v]["X"] if v != "original" else [(p, x) for p, x, _ in series["X"]]) if o[0] >= cfg.get("start", START)]
                     for v in cfg["views"]}
            issues = validate(ind, series, views, stored.get(code, {}))
        else:
            issues = ["series missing from the response"]
            if code not in stored:
                result["unavailable"].append(code)
                continue
        if issues:
            result["issues"].append(f"{code}: {'; '.join(issues)}")
            if code in stored:
                result["kept"].append(code)
                columns[code], meta[code] = stored[code], old_doc["countries"][code]
            continue
        columns[code] = {v: s for v, s in views.items() if s}
        meta[code] = {"retrieved_at": now, "seasonal_adjustment": adjustment or "NSA",
                      "first": views[cfg["views"][0]][0][0], "last": views[cfg["views"][0]][-1][0],
                      "notes": notes_for(ind, code, series, views[cfg["views"][0]], adjustment, newest)}
    if not columns:
        raise ValueError("no country passed validation")
    periods = sorted({p for v in columns.values() for s in v.values() for p, _ in s})
    values = {}
    for view in cfg["views"]:
        values[view] = {}
        for code, v in sorted(columns.items()):
            if view in v:
                lookup = dict(v[view])
                values[view][code] = [lookup.get(p) for p in periods]
    shared = [n for n in next(iter(meta.values()))["notes"] if len(meta) > 5 and all(n in m["notes"] for m in meta.values())]
    for m in meta.values():
        m["notes"] = [n for n in m["notes"] if n not in shared]
    doc = {"id": ind["id"], "retrieved_at": now, "frequency": ind["frequency"], "periods": periods, "values": values,
           "countries": meta, "common_notes": shared, "notes": {c: m["notes"] for c, m in meta.items() if m["notes"]},
           "unavailable": sorted(result["unavailable"]), "comparison": comparison(own_ind, columns)}
    core.write(path, json.dumps(doc, ensure_ascii=False, separators=(",", ":")))
    result["stored"] = len(columns)
    result["status"] = "failed" if result["issues"] else "ok"
