# Greek Economy Monitor

Public dashboard on the Greek economy, by MoneyMinority. Status: pipeline, country data and website are built. The website is in `web/`, see [web/README.md](web/README.md). Live at https://moneyminority.com/greek-economy/.

## Set-up on macOS

Install Python 3.11 or newer (`brew install python`), then from this folder:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r pipeline/requirements.txt
```

## Commands

Run these inside `pipeline/`, with the virtual environment active.

| Task | Command |
|---|---|
| Fetch, validate and calculate all indicators | `python -m gem.update` |
| Update one indicator | `python -m gem.update real_gdp` |
| Run the tests | `python -m pytest` |
| Compare the data with a second source | `python -m gem.crosscheck` |
| Regenerate DATA_SOURCES.md | `python -m gem.docs` |

`gem.update` exits with code 1 if any series fails. The last valid file of that series stays in place.
`reports/last_update.md` shows the result of the last run. Run `gem.docs` only after a full update.

To run or build the website, see `web/README.md`.

## Where things are

- `registry/countries.json`: EU countries and their Greek names
- `registry/indicators.json`: the 15 indicators, their queries, units, texts and notes
- `pipeline/gem/`: Python data pipeline
- `data/raw/`: provider responses as parsed from the API
- `data/processed/`: one JSON file per indicator, for the frontend
- `data/processed/countries/`: the other EU countries, one file per indicator
- `data/revisions/`: values that a provider changed later, one CSV per indicator, created at the first revision
- `data/status.json`: last successful update and overdue series
- `reports/`: result of the last update
- [Architecture](ARCHITECTURE.md), [plan](PROJECT_PLAN.md), [data dictionary](DATA_DICTIONARY.md), [sources](DATA_SOURCES.md), [methodology](METHODOLOGY.md), [deployment](DEPLOYMENT.md)

## Automatic updates

`.github/workflows/update-data.yml` runs every day at 10:23 UTC. It tests the pipeline, fetches and checks the data, compares it with a second source, tests and builds the website, and commits the data to `main`. After a successful run, `publish.yml` rebuilds the site with the new data and publishes it, see [DEPLOYMENT.md](DEPLOYMENT.md). The built website is kept for 7 days as a download on the run's page.

To run it by hand: GitHub, tab **Actions**, **Update data**, **Run workflow**. The field takes indicator IDs, for example `real_gdp hicp_inflation`, or stays empty for all.

If an indicator fails, the run ends red and GitHub notifies you. The others are updated and the failed one keeps its last valid data. The run's summary shows the reason. Scheduled times on GitHub can slip by some minutes.

`.github/workflows/ci.yml` tests every pull request and every change to `main`.
