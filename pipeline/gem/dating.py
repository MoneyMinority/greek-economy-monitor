"""Business cycle dating on quarterly real GDP (Harding and Pagan 2002, "BBQ").

A peak is a quarter higher than the two before and the two after it, a trough the
opposite. Peaks and troughs alternate, a phase lasts at least 2 quarters and a full
cycle at least 5. These are the published rules; no number here was fitted to Greece.
"""


def turning_points(y, window=2, min_phase=2, min_cycle=5):
    n = len(y)
    pts = []
    for i in range(window, n - window):
        around = [y[i + k] for k in range(-window, window + 1) if k]
        if all(y[i] > v for v in around):
            pts.append((i, "P"))
        elif all(y[i] < v for v in around):
            pts.append((i, "T"))
    changed = True
    while changed:
        changed = False
        for a, b in zip(pts, pts[1:]):
            if a[1] == b[1]:  # keep the more extreme of two equal turning points
                better = max if a[1] == "P" else min
                keep = better(a, b, key=lambda t: y[t[0]])
                pts.remove(b if keep is a else a)
                changed = True
                break
            wrong = (y[b[0]] <= y[a[0]]) if a[1] == "T" else (y[b[0]] >= y[a[0]])
            if b[0] - a[0] < min_phase or wrong:
                pts.remove(a); pts.remove(b)
                changed = True
                break
        else:
            for a, b in zip(pts, pts[2:]):
                if b[0] - a[0] < min_cycle:  # drop the shallower one and what lies between
                    i = pts.index(a)
                    better = max if a[1] == "P" else min
                    keep = better(a, b, key=lambda t: y[t[0]])
                    drop = b if keep is a else a
                    pts.remove(pts[i + 1]); pts.remove(drop)
                    changed = True
                    break
    return pts


def recessions(periods, y, min_depth=0.0):
    """[(peak period, trough period or None, depth in %)]. min_depth is only for sensitivity tests."""
    pts, out = turning_points(y), []
    for k, (i, kind) in enumerate(pts):
        if kind == "P":
            j = pts[k + 1][0] if k + 1 < len(pts) else None
            low = y[j] if j is not None else min(y[i:])
            depth = (low / y[i] - 1) * 100
            if -depth >= min_depth:
                out.append((periods[i], periods[j] if j is not None else None, depth))
    return out
