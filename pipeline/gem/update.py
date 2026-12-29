"""Fetch, validate, transform and store the registered indicators.

Usage (from the pipeline folder):
    python -m gem.update               all indicators
    python -m gem.update real_gdp      only the named ones

Exit code 1 means at least one indicator failed. A failed indicator keeps its
last valid file in data/processed untouched. The same holds for each country in
data/processed/countries.
"""
import csv
import json
import logging
import sys
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlencode

from . import countries, households, http, recession
from .providers import ecb, eurostat
from .transform import derive, headline, minus, share_of_last_4
from .validate import check, compare, end_date, shift, unusual_last_move

ROOT = Path(__file__).resolve().parents[2]
GRACE_DAYS = 7  # holidays and small delays must not mark a series as overdue
log = logging.getLogger("gem.update")


def second_input(r, areas):
    """What `combine` needs besides the main series: (parsed response, raw response, url).

    share_of_last_4: a denominator per area. minus: one reference country for all areas.
    """
    c = r["combine"]
    params = {**c["params"], "geo": c["reference"] if "reference" in c else sorted(set(areas))}
    js = eurostat.fetch(c["dataset"], params)
    url = eurostat.BASE + c["dataset"] + "?" + urlencode({"format": "JSON", "lang": "EN", **params}, doseq=True)
    return {s["dims"]["geo"]: s["obs"] for s in eurostat.parse(js).values()}, js, url


def combine(r, obs, other, geo):
    """Calculated series, e.g. a yield minus the German one. The flag of the main input is kept."""
    c = r["combine"]
    ref = other.get(c.get("reference", geo), [])
    flags = {o[0]: o[2] for o in obs}
    return [(p, v, flags[p]) for p, v in {"minus": minus, "share_of_last_4": share_of_last_4}[c["op"]](obs, ref)]


def fetch(ind):
    """Return (url, raw_text, extension, {series_name: obs}, dataset_updated)."""
    r = ind["retrieval"]
    url, raw, ext, series, updated = fetch_main(ind)
    if "combine" in r:
        geo = r["combine"].get("geo", r["geo"])
        other, js, second_url = second_input(r, geo.values())
        series = {a: x for a, obs in series.items() if (x := combine(r, obs, other, geo[a]))}
        url, raw, ext = f"{url} {second_url}", json.dumps({"main": raw, "second": js}), "json"
    return url, raw, ext, series, updated


def fetch_main(ind):
    r = ind["retrieval"]
    if r["provider"] == "ecb":
        raws, out, urls = [], {}, []
        for area, key in r.get("keys", {"EA": r.get("key")}).items():  # "keys": one series per area
            raws.append(ecb.fetch(r["flow"], key))
            parsed = ecb.parse(raws[-1])
            if len(parsed) != 1:
                raise http.FetchError(f"{area}: expected one series, got {list(parsed)}")
            out[area] = next(iter(parsed.values()))["obs"]
            urls.append(f"{ecb.BASE}{r['flow']}/{key}?format=csvdata")
        return " ".join(urls), "\n".join(raws), "csv", out, None
    adj = r["params"].get("s_adj")
    params = {**r["params"], "geo": sorted(set(r["geo"].values()))}
    if isinstance(adj, dict):  # a different adjustment per area, e.g. {"EL": "SA", "EA": "SCA"}
        params["s_adj"] = sorted(set(adj.values()))
    js = eurostat.fetch(r["dataset"], params)
    url = eurostat.BASE + r["dataset"] + "?" + urlencode({"format": "JSON", "lang": "EN", **params}, doseq=True)
    out = {}
    for s in eurostat.parse(js).values():
        for area, code in r["geo"].items():
            if s["dims"]["geo"] == code and not (isinstance(adj, dict) and s["dims"]["s_adj"] != adj[area]):
                name = f"{area}.{s['dims']['s_adj']}" if isinstance(adj, list) else area
                if name in out:
                    raise http.FetchError(f"query is ambiguous: two series for {name}")
                out[name] = s["obs"]
    return url, json.dumps(js), "json", out, js.get("updated")


def expected_series(ind):
    adj = ind["retrieval"].get("params", {}).get("s_adj")
    areas = ind["retrieval"]["geo"]
    return {f"{a}.{x}" for a in areas for x in adj} if isinstance(adj, list) else set(areas)


def next_release_by(ind, last_period):
    """Date by which the following period should be out. None for irregular series."""
    if ind["frequency"] == "IRREGULAR":
        return None
    due = end_date(shift(last_period, 1)) + timedelta(days=ind["expected_publication_lag_days"] + GRACE_DAYS)
    return due.isoformat()


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(text, encoding="utf-8")
    tmp.replace(path)


def log_revisions(ind_id, revisions, now):
    path = ROOT / "data/revisions" / f"{ind_id}.csv"
    path.parent.mkdir(parents=True, exist_ok=True)
    new = not path.exists()
    with open(path, "a", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        if new:
            w.writerow(["detected_at", "series", "period", "old_value", "new_value"])
        w.writerows([now, *r] for r in revisions)


def update(ind):
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    result = {"id": ind["id"], "checked_at": now, "status": "failed", "issues": [], "warnings": [],
              "revised_values": 0, "new_periods": 0, "series": {}}
    try:
        _update(ind, now, result)
    except Exception as exc:  # any problem must leave the stored data alone
        log.exception("%s failed", ind["id"])
        result["issues"].append(f"{type(exc).__name__}: {exc}")
        result["status"] = "failed"
    return result


def _update(ind, now, result):
    out_file = ROOT / "data/processed" / f"{ind['id']}.json"
    stored = json.loads(out_file.read_text(encoding="utf-8")) if out_file.exists() else {}
    if stored.get("retrieval") != ind["retrieval"]:
        stored = {}  # the definition changed, so old values are not comparable
    url, raw, ext, series, dataset_updated = fetch(ind)
    result["url"] = url
    issues = result["issues"]
    issues += [f"{n}: series missing from the response" for n in sorted(expected_series(ind) - set(series))]
    lo, hi = ind["plausible_range"]
    freq = "D" if ind["frequency"] == "IRREGULAR" else ind["frequency"]
    revisions, stale_after = [], {}
    for name, obs in sorted(series.items()):
        for issue in check(obs, freq, lo, hi):
            known = [f"gap before {shift(p, 1)}" for p in ind["known_gaps"]] if name.startswith("EL") else []
            (result["warnings"] if issue in known else issues).append(f"{name}: {issue}")
        old = stored.get("series", {}).get(name, [])
        problems, changed = compare(old, obs)
        issues += [f"{name}: {p}" for p in problems]
        revisions += [(name, *c) for c in changed]
        result["new_periods"] += len({o[0] for o in obs} - {o[0] for o in old}) if old else 0
        if warning := unusual_last_move(obs):
            result["warnings"].append(f"{name}: {warning}")
        stale_after[name] = next_release_by(ind, obs[-1][0])
        result["series"][name] = {"count": len(obs), "first": obs[0][0], "last": obs[-1][0], "latest": obs[-1][1],
                                  "flag": obs[-1][2], "next_release_by": stale_after[name]}
    if issues:
        return
    derived = derive(ind, series)
    payload = {**ind, "request_url": url, "retrieved_at": now, "dataset_updated": dataset_updated,
               "validation_status": "verified", "warnings": result["warnings"],
               "latest_observation": {n: s["last"] for n, s in result["series"].items()},
               "next_release_by": stale_after, "headline_values": headline(ind, series, derived),
               "observation_fields": ["period", "value", "flag"], "series": series, "derived": derived}
    write(ROOT / "data/raw" / f"{ind['id']}.{ext}", raw)
    if revisions:
        log_revisions(ind["id"], revisions, now)
    write(out_file, json.dumps(payload, ensure_ascii=False, separators=(",", ":")))
    result["revised_values"] = len(revisions)
    result["status"] = "ok"


def write_status(indicators, today=None):
    """data/status.json: what is stored now and whether each series is overdue."""
    today = (today or datetime.now(timezone.utc).date()).isoformat()
    items = {}
    for ind in indicators:
        path = ROOT / "data/processed" / f"{ind['id']}.json"
        if not path.exists():
            items[ind["id"]] = {"available": False}
            continue
        d = json.loads(path.read_text(encoding="utf-8"))
        items[ind["id"]] = {"available": True, "retrieved_at": d["retrieved_at"], "latest_observation": d["latest_observation"],
                            "next_release_by": d["next_release_by"],
                            "overdue": sorted(n for n, due in d["next_release_by"].items() if due and due < today)}
    times = [i["retrieved_at"] for i in items.values() if i["available"]]
    write(ROOT / "data/status.json", json.dumps(
        {"last_successful_update": max(times, default=None), "indicators": items}, indent=2))
    return items


def write_report(results, status, pages=()):
    lines = ["# Last update", "", f"Finished {datetime.now(timezone.utc).isoformat(timespec='seconds')}. "
             f"{sum(r['status'] == 'ok' for r in results)} of {len(results)} indicators updated.", "",
             "| Indicator | Status | New periods | Revised values | Overdue | Countries | Notes |", "|---|---|---|---|---|---|---|"]
    for r in results:
        c = r.get("countries", {"status": "-", "stored": "", "issues": []})
        notes = "; ".join(r["issues"] + r["warnings"] + c["issues"]).replace("|", "/")
        overdue = ", ".join(status[r["id"]].get("overdue", [])) or "-"
        lines.append(f"| {r['id']} | {r['status']} | {r['new_periods']} | {r['revised_values']} | {overdue} | {c['status']} {c['stored']} | {notes} |")
    for page in pages:
        lines += ["", f"{page['id'].capitalize()} page (`data/{page['id']}/`): {page['status']} {'; '.join(page['issues'])}".rstrip()]
    write(ROOT / "reports/last_update.md", "\n".join(lines) + "\n")
    write(ROOT / "reports/last_update.json", json.dumps(results, ensure_ascii=False, indent=2))


def load_registry():
    return json.loads((ROOT / "registry/indicators.json").read_text(encoding="utf-8"))["indicators"]


def main(names):
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    indicators = load_registry()
    if unknown := set(names) - {i["id"] for i in indicators}:
        sys.exit(f"Unknown indicators: {', '.join(sorted(unknown))}")
    with ThreadPoolExecutor(4) as pool:
        results = list(pool.map(update, [i for i in indicators if not names or i["id"] in names]))
        chosen = [i for i, r in zip([i for i in indicators if not names or i["id"] in names], results) if i["countries"]]
        for r in pool.map(countries.update, chosen):
            next(x for x in results if x["id"] == r["id"])["countries"] = r
    pages = [m.update() for m in (households, recession) if not names or set(names) & set(m.STORED.values())]
    for page in pages:
        log.info("%-24s %-6s %s", f"{page['id']} page", page["status"], "; ".join(page["issues"]))
    write_report(results, write_status(indicators), pages)
    for r in results:
        log.info("%-24s %-6s new=%s revised=%s %s", r["id"], r["status"], r["new_periods"], r["revised_values"],
                 "; ".join(r["issues"] + r["warnings"]))
        if c := r.get("countries"):
            log.info("%-24s %-6s countries: %s stored, %s kept from before %s", "", c["status"], c["stored"], len(c["kept"]), "; ".join(c["issues"]))
    ok = all(p["status"] == "ok" for p in pages) and all(r["status"] == "ok" and r.get("countries", {}).get("status", "ok") == "ok" for r in results)
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
