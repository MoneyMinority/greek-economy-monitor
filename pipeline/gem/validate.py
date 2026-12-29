"""Structural checks on a parsed series."""
import re
from datetime import date, timedelta


def ordinal(period):
    if m := re.fullmatch(r"(\d{4})-Q([1-4])", period):
        return "Q", int(m[1]) * 4 + int(m[2])
    if m := re.fullmatch(r"(\d{4})-(\d{2})", period):
        return "M", int(m[1]) * 12 + int(m[2])
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", period):
        return "D", None
    if re.fullmatch(r"\d{4}", period):
        return "A", int(period)
    raise ValueError(f"Unknown period format: {period}")


def shift(period, n):
    """The period n steps after `period` (n may be negative). Q, M and A only."""
    freq, _ = ordinal(period)
    if freq == "D":
        raise ValueError("daily periods cannot be shifted")
    if freq == "A":
        return str(int(period) + n)
    size = 4 if freq == "Q" else 12
    total = int(period[:4]) * size + int(period[6:] if freq == "Q" else period[5:]) - 1 + n
    year, part = divmod(total, size)
    return f"{year}-Q{part + 1}" if freq == "Q" else f"{year}-{part + 1:02d}"


def end_date(period):
    """Last calendar day of a Q, M or A period."""
    nxt = shift(period, 1)
    freq, _ = ordinal(period)
    month = {"Q": lambda: int(nxt[6:]) * 3 - 2, "M": lambda: int(nxt[5:]), "A": lambda: 1}[freq]()
    return date(int(nxt[:4]), month, 1) - timedelta(days=1)


def check(obs, expected_freq, minimum=None, maximum=None):
    """Return a list of issues. An empty list means the series passed."""
    if not obs:
        return ["no observations"]
    issues = []
    periods = [o[0] for o in obs]
    if len(set(periods)) != len(periods):
        issues.append("duplicate periods")
    if periods != sorted(periods):
        issues.append("not in chronological order")
    parsed = [ordinal(p) for p in periods]
    if {f for f, _ in parsed} != {expected_freq}:
        issues.append(f"unexpected frequency {sorted({f for f, _ in parsed})}")
    elif expected_freq != "D":
        gaps = [periods[i] for i in range(1, len(parsed)) if parsed[i][1] - parsed[i - 1][1] > 1]
        if gaps:
            issues.append(f"gap before {', '.join(gaps[:5])}")
    values = [o[1] for o in obs]
    if minimum is not None and min(values) < minimum:
        issues.append(f"value {min(values)} below plausible minimum {minimum}")
    if maximum is not None and max(values) > maximum:
        issues.append(f"value {max(values)} above plausible maximum {maximum}")
    return issues


def compare(old, new):
    """Compare a stored series with a fresh one: (problems, revisions).

    Problems block the update. Revisions are normal and are only logged as
    (period, old_value, new_value); new_value is None if the period disappeared.
    """
    before, after = {o[0]: o[1] for o in old}, {o[0]: o[1] for o in new}
    if not before:
        return [], []
    problems = []
    if max(after) < max(before):
        problems.append(f"latest period went back from {max(before)} to {max(after)}")
    lost = [p for p in before if p not in after]
    if len(lost) > 0.05 * len(before):
        problems.append(f"{len(lost)} of {len(before)} stored periods disappeared")
    return problems, [(p, v, after.get(p)) for p, v in sorted(before.items()) if after.get(p) != v]


def unusual_last_move(obs):
    """Warn when the newest step is larger than every earlier one. Never blocks."""
    steps = [abs(b[1] - a[1]) for a, b in zip(obs, obs[1:])]
    if len(steps) > 24 and steps[-1] > max(steps[:-1]):
        return f"largest move on record in {obs[-1][0]}: {obs[-2][1]} -> {obs[-1][1]}"
    return None
