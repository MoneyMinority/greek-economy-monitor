"""Order of the indicators on the recession page: how clearly each one set Greek recession months apart.

    python ranking.py    # reads the stored data, writes web/src/lib/ranking.json

Score = AUC in %: how often a recession month was worse than a calm month, over all pairs. 50 is a coin toss.
All indicators use the same months, from 2004 (the first full year that every series has) until six months before
the last GDP quarter, because later quarters cannot be dated yet. Months are the ones a value describes, not the day
it was published, so this says nothing about warning. The order is fixed until someone runs this again.
GDP is not scored, because the recessions are dated from it. It stands first by definition.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
START = 2004 * 12
# id: the bad direction (1 = high, -1 = low)
BAD = {"financial_stress": 1, "employment": -1, "profits": -1, "economic_sentiment": -1, "lending_standards": 1, "building_permits": -1,
       "retail_sales_volume": -1, "industrial_production": -1, "bond_spread": 1, "unemployment_rise": 1, "real_income": -1,
       "tourism_nights": -1, "credit_growth": -1, "consumer_confidence": -1}


def months(period):
    year = int(period[:4])
    if "Q" in period:
        return [year * 12 + (int(period[6]) - 1) * 3 + k for k in range(3)]
    return [year * 12 + int(period[5:7]) - 1]


def auc(bad, calm):
    return sum((a > b) + 0.5 * (a == b) for a in bad for b in calm) / len(bad) / len(calm)


def main():
    monitor = json.loads((ROOT / "data/recession/monitor.json").read_text(encoding="utf-8"))
    recession = {t for r in monitor["recessions"] for t in range(months(r["from"])[0], months(r["to"] or monitor["gdp_until"])[-1] + 1)}
    end = months(monitor["gdp_until"])[-1] - 6

    def series(name):
        if name in monitor["indicators"]:
            obs = monitor["indicators"][name]["series"]
        else:
            d = json.loads((ROOT / "data/processed" / f"{name}.json").read_text(encoding="utf-8"))
            obs = d["series"]["EL"] if d["headline"] == "original" else d["derived"][d["headline"]]["EL"]
        return {t: o[1] for o in obs for t in months(o[0]) if START <= t <= end}

    scores = {}
    for name, sign in BAD.items():
        s = series(name)
        scores[name] = auc([sign * v for t, v in s.items() if t in recession], [sign * v for t, v in s.items() if t not in recession])
    order = ["real_gdp", *sorted(scores, key=scores.get, reverse=True)]
    out = {"from": START // 12, "gdp_until": monitor["gdp_until"], "order": order, "score": {n: round(100 * scores[n]) for n in order[1:]}}
    (ROOT / "web/src/lib/ranking.json").write_text(json.dumps(out, indent=1) + "\n")
    for i, n in enumerate(order, 1):
        print(f"{i:2} {n:24}{out['score'].get(n, '')}")


if __name__ == "__main__":
    main()
