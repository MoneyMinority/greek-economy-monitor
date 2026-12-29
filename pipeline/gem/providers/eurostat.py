"""Eurostat Dissemination API (JSON-stat 2.0)."""
from .. import http

BASE = "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"


def fetch(dataset, params):
    return http.get(BASE + dataset, {"format": "JSON", "lang": "EN", **params}).json()


def parse(js):
    """Return {key: {"dims": {...}, "obs": [(period, value, flag), ...]}}.

    `key` joins the codes of every dimension with more than one category, except
    time. Missing cells are left out: they are never turned into zero.
    """
    ids, size = js["id"], js["size"]
    codes = {}
    for d in ids:
        index = js["dimension"][d]["category"]["index"]
        codes[d] = list(index) if isinstance(index, list) else sorted(index, key=index.get)
    values, status = js.get("value", {}), js.get("status", {})
    if isinstance(values, list):
        values = {str(i): v for i, v in enumerate(values)}
    if isinstance(status, list):
        status = {str(i): v for i, v in enumerate(status)}
    varying = [d for d, n in zip(ids, size) if n > 1 and d != "time"]
    out = {}
    for pos, value in values.items():
        if value is None:
            continue
        rest, dims = int(pos), {}
        for d, n in zip(reversed(ids), reversed(size)):
            rest, i = divmod(rest, n)
            dims[d] = codes[d][i]
        period = dims.pop("time")
        key = ".".join(dims[d] for d in varying)
        out.setdefault(key, {"dims": dims, "obs": []})["obs"].append(
            (period, value, status.get(pos, "")))
    for s in out.values():
        s["obs"].sort()
    return out
