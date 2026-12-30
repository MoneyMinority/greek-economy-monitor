# Data dictionary

## Processed file: `data/processed/<id>.json`

| Field | Meaning |
|---|---|
| `id` | Unique indicator ID |
| `name_el`, `name_en` | Display names |
| `category` | activity, labour, prices, consumption, sentiment, public_finance, rates |
| `explanation_el`, `why_it_matters_el` | Plain-language Greek texts |
| `official_source`, `source_url`, `request_url` | Provider, human-readable page, exact API request |
| `retrieval` | Provider, dataset, query parameters and area codes |
| `frequency` | Q quarterly, M monthly, IRREGULAR dates of change |
| `unit` | Unit of the stored values |
| `seasonal_adjustment` | NSA none, SA seasonal, CA calendar, SCA both |
| `calculation` | Description of the headline figure |
| `headline` | Transformation shown as the main number |
| `headline_values` | Per area: latest and previous headline value, periods and change, already rounded |
| `decimals` | Decimals to display |
| `change_unit` | Unit of `change`: `pp` percentage points or `points` |
| `expected_publication_lag_days` | Days from the end of the period to the usual release, with a small margin. An estimate, used to flag stale data |
| `plausible_range` | Limits for validation |
| `derived` | Calculated series: `derived[transformation][area]`, each observation `[period, value]` |
| `next_release_by` | Per series: the date after which it counts as overdue. `null` if irregular |
| `warnings` | Remarks from validation |
| `dataset_updated` | Date Eurostat last updated the dataset, not the series |
| `transformations` | Allowed transformations. Anything not listed must not be offered |
| `known_gaps` | Documented missing periods |
| `methodological_notes` | Breaks and limitations |
| `retrieved_at` | Retrieval date (UTC) |
| `latest_observation` | Latest period per series |
| `validation_status` | `verified` |
| `observation_fields` | Order of the values in each observation |
| `series` | Observations per series |

Series names are `EL` and `EA`. Industrial production and retail sales have two adjustments each: `EL.SCA`, `EL.CA`, `EA.SCA`, `EA.CA`.

An observation is `["2026-Q3", 52212.3, "p"]`: period, value, provider flag. Periods look like `2026-Q3`, `2026-11` or `2026-12-23`.

## Dates

- Observation date: the period the value describes.
- Retrieval date: when the pipeline fetched it.
- Publication date: the providers do not give one per series. `dataset_updated` is the nearest available.

## Transformations

| Name | Meaning | Unit |
|---|---|---|
| `original` | Published value, in `series` | as published |
| `yoy_pct` | Change on the same period of the previous year | % |
| `yoy_pct_avg3` | The same, on the 3-month average | % |
| `qoq_pct`, `mom_pct` | Change on the previous period | % |
| `change`, `change_1y` | Difference from the previous period, or a year earlier | pp or points |
| `rolling_avg_3` | Average of the last three months | as published |
| `rolling_sum_12` | Sum of the last twelve months | as published |
| `index_100` | Average of 2021 = 100 | index |

## `data/status.json`

`last_successful_update`, and per indicator `available`, `retrieved_at`, `latest_observation`, `next_release_by` and `overdue` (list of series at the time of the run). The website should compare `next_release_by` with today's date.

## `data/revisions/<id>.csv`

`detected_at, series, period, old_value, new_value`. An empty new value means the period disappeared.

## `data/households/costs.json`

`base` (year whose average is 100), `period` (newest quarter that all six series have), `periods`, `values[series][]` (`null` if missing), `change` (% from the base average to `period`), `sources[series]` (`label_el`, `url`), `retrieved_at`. Series: `wages`, `prices`, `food`, `rents`, `energy`, `house_prices`. `annual[series][year]`: yearly averages, whole years only, each series on its own scale (official for the four price indices, mean of the quarters for `wages` and `house_prices`). `full_time_pay`: `year` is the newest year that all series share; average annual pay of a full-time employee in euro by year, its change since the base year and the change of prices over the same years. Not an indicator: it is not in the registry.

## `data/households/hardship.json`

`year` (newest survey year that all four have for `EL` and `EA`), `indicators[id]`: `values[area][year]` (% of people; a missing year has no key), `flags[area][year]` (Eurostat flags, only where there is one), `source`. Areas `EL`, `EA`, `EU27`. `countries[code][year]`: the same share for the other EU countries, for the comparison on the overview; a country with a problem keeps its stored values.

## `data/recession/monitor.json`

`recessions[]`: `from` and `to` (first and last quarter of falling GDP; `to` is `null` while GDP has not turned), `depth_pct` (peak to trough). `gdp_until`. `indicators[id]`: `frequency`, `period` and `value` (latest, rounded to `decimals`), `computed`, `source`, `series` of `[period, value]`. These series belong to one page and are not in the registry. No thresholds or probabilities.

## Other countries: `data/processed/countries/<id>.json`

| Field | Meaning |
|---|---|
| `periods` | All periods, from 2000 |
| `values` | `values[transformation][country]`, one number per period, `null` if missing |
| `countries` | Per country: `retrieved_at`, `seasonal_adjustment`, `first`, `last`, `notes` |
| `notes`, `common_notes` | Greek texts: per country, and those valid for all |
| `unavailable` | Countries without a comparable series |
| `comparison` | Headline of every country, with `EL` and, where it exists, `EA`, for the newest Greek period that at least half of them have published |

Codes are Eurostat's, plus `EU27`. `EL` and `EA` are in the main file only. Names are in `registry/countries.json`; its `featured` list holds the countries the owner wants offered first, in order. The registry field `countries` sets which transformations are stored; `null` means no file; its `retrieval` names another source for these countries, `pct_range` a wider limit for growth rates. `retrieval.combine` describes a calculation from two published series (`minus` a reference country, `share_of_last_4` quarters); its result is stored as `original` and the field `computed` is true. The optional registry field `source_label_el` is the source as visitors should read it.
