"""Write the dated Greek recessions for the trial tab in web/. Run again after a GDP revision.

Before the tab goes live this has to move into the daily pipeline, because the dates change with GDP.
"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT / "pipeline"))
from dating import recessions  # noqa: E402
from gem.validate import shift  # noqa: E402

gdp = json.loads((ROOT / "data/processed/real_gdp.json").read_text())
obs = gdp["series"]["EL"]
found = recessions([o[0] for o in obs], [o[1] for o in obs])
out = {"gdp_until": obs[-1][0],
       "recessions": [{"from": shift(peak, 1), "to": trough, "depth_pct": round(depth, 1)} for peak, trough, depth in found]}
(ROOT / "web/src/lib/recessions.json").write_text(json.dumps(out, indent=1) + "\n")
print(out)
