"""Derived series. Input and output are lists of (period, value).

A result exists only when every value it needs exists. Gaps stay gaps.
"""
from .validate import shift

BASE_YEAR = "2021"
PER_YEAR = {"Q": 4, "M": 12}


def pct_change(s, lag):
    v = dict(s)
    out = []
    for p, x in s:
        base = v.get(shift(p, -lag))
        if base is not None and base > 0:
            out.append((p, (x / base - 1) * 100))
    return out


def difference(s, lag):
    v = dict(s)
    return [(p, x - v[shift(p, -lag)]) for p, x in s if shift(p, -lag) in v]


def step_difference(s):
    """Changes of a series that lists only dates of change.

    The ECB also lists dates on which another of its rates moved. Those are no change here.
    """
    return [(b[0], b[1] - a[1]) for a, b in zip(s, s[1:]) if b[1] != a[1]]


def rolling_average(s, n=3):
    v = dict(s)
    out = []
    for p, _ in s:
        window = [v.get(shift(p, -k)) for k in range(n)]
        if None not in window:
            out.append((p, sum(window) / n))
    return out


def rolling_sum(s, n):
    """Sum of the last n periods. None of them may be missing."""
    return [(p, x * n) for p, x in rolling_average(s, n)]


def share_of_last_4(num, den):
    """Sum of the last four quarters of num in % of the same sum of den."""
    top, bottom = rolling_sum([o[:2] for o in num], 4), dict(rolling_sum([o[:2] for o in den], 4))
    return [(p, round(x / bottom[p] * 100, 4)) for p, x in top if p in bottom]


def minus(a, b):
    """a - b for the periods that both have."""
    v = {o[0]: o[1] for o in b}
    return [(o[0], round(o[1] - v[o[0]], 4)) for o in a if o[0] in v]


def index_100(s, freq):
    """Average of BASE_YEAR = 100. Needs the complete base year."""
    base = [x for p, x in s if p.startswith(BASE_YEAR)]
    if len(base) != PER_YEAR[freq]:
        return []
    mean = sum(base) / len(base)
    return [(p, x / mean * 100) for p, x in s]


def derive(ind, series):
    """Return {transformation: {area: [(period, value), ...]}} for one indicator."""
    freq, out = ind["frequency"], {}
    for area in ind["retrieval"]["geo"]:
        def pick(adj):
            obs = series.get(area) or series[f"{area}.{adj}"]
            return [(o[0], o[1]) for o in obs]
        level, yoy_source = pick("SCA"), pick("CA")
        year = PER_YEAR.get(freq)
        make = {
            "yoy_pct": lambda: pct_change(yoy_source, year),
            "yoy_pct_avg3": lambda: pct_change(rolling_average(yoy_source), year),
            "qoq_pct": lambda: pct_change(level, 1),
            "mom_pct": lambda: pct_change(level, 1),
            "change": lambda: step_difference(level) if freq == "IRREGULAR" else difference(level, 1),
            "change_1y": lambda: difference(level, year),
            "rolling_avg_3": lambda: rolling_average(level),
            "rolling_sum_12": lambda: rolling_sum(level, 12),
            "index_100": lambda: index_100(level, freq),
        }
        for name in ind["transformations"]:
            if name != "original":
                out.setdefault(name, {})[area] = [(p, round(v, 4)) for p, v in make[name]()]
    return out


def headline(ind, series, derived):
    """Latest and previous headline value per area, ready to display.

    The change is the difference of the rounded values, so that the three
    numbers a reader sees always add up.
    """
    d, name, out = ind["decimals"], ind["headline"], {}
    for area in ind["retrieval"]["geo"]:
        s = derived[name][area] if name != "original" else [(o[0], o[1]) for o in series[area]]
        if not s:
            continue
        item = {"period": s[-1][0], "value": round(s[-1][1], d)}
        if ind["frequency"] == "IRREGULAR":  # the last different rate
            prev = next((o for o in reversed(s) if o[1] != s[-1][1]), (None, None))
        else:
            before = shift(s[-1][0], -1)
            prev = (before, dict(s).get(before))
        item["previous_period"] = prev[0]
        item["previous"] = None if prev[1] is None else round(prev[1], d)
        item["change"] = None if prev[1] is None else round(item["value"] - item["previous"], d)
        out[area] = item
    return out
