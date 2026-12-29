"""ECB Data Portal API (SDMX 2.1 REST, CSV)."""
import csv
import io

from .. import http

BASE = "https://data-api.ecb.europa.eu/service/data/"


def fetch(flow, key, **params):
    return http.get(f"{BASE}{flow}/{key}", {"format": "csvdata", **params}).text


def parse(text):
    """Return {series_key: {"dims": attributes, "obs": [(period, value, flag)]}}."""
    out = {}
    for row in csv.DictReader(io.StringIO(text)):
        if row["OBS_VALUE"] in ("", "NaN"):
            continue
        s = out.setdefault(row["KEY"], {"dims": row, "obs": []})
        s["obs"].append((row["TIME_PERIOD"], float(row["OBS_VALUE"]), row.get("OBS_STATUS", "")))
    for s in out.values():
        s["obs"].sort()
    return out
