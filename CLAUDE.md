# Working rules

- Talk to the owner in Greek. Code, file names and technical docs are in English. Text for site visitors is in natural Greek.
- Never invent dataset codes, endpoints or values. Never swap a missing series for a different concept.
- `registry/indicators.json` is the single source of truth for indicators. Regenerate DATA_SOURCES.md after changing it.
- Missing values stay missing. Never write zero and never interpolate.
- Changes in rates are percentage points. Do not calculate growth of a growth rate.
- For industrial production and retail sales, yoy comes from the CA series, levels and mom from SCA.
- A failed fetch or validation must not overwrite `data/processed`.
- `compare` in `validate.py` blocks lost history. If a provider really shortened a series, check it at the source before deleting the stored file.
- The daily workflow commits `data/` and `reports/` to `main`. Pull before you change them, and do not edit them by hand.
- Do not widen a `plausible_range` until you have checked the value at the source, and note why.
- Do not touch the live WordPress site without the owner's explicit approval. New data go live automatically (approved 2026-12-29). New website code goes live only when the owner approves it: never change `.github/website-version` before that.
- The recession tab and the leading indicators on the overview are hidden (`web/src/lib/features.ts`). Their data and tests stay.
- The recession page (Phase 9, approved 2026-12-29) describes only: no thresholds, signals, forecasts or probabilities. Recession dates follow the published rule in METHODOLOGY.md.
- Before finishing: `cd pipeline && python -m pytest`. After changing `transform.py` also run `python -m gem.crosscheck`.
