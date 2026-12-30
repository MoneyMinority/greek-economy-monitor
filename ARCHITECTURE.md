# Architecture

```
Eurostat API, ECB API
        |  Python pipeline (daily, GitHub Actions)
        v
fetch -> validate -> store raw -> transform -> data/processed/*.json
                                                    |
                                                    v
              React + TypeScript + Vite + Tailwind + ECharts (static build)
                                                    |
                                                    v
                     static files under a configurable base path (/greek-economy/)
```

- The visitor's browser reads only static JSON. It never calls a statistical provider.
- No database, server, login or paid API.
- **Providers** (`pipeline/gem/providers/`): one module per API with `fetch` and `parse`. `parse` returns the same structure for every provider. A new provider is one new module plus a branch in `update.fetch`.
- **Registry**: adding an indicator from a known provider needs only a new registry entry. Areas are a map (`"EL": "EL", "EA": "EA21"`), so other EU countries are added there.
- **Other countries** (`pipeline/gem/countries.py`): all EU countries in one request per indicator, as a separate file, so the main files stay small. A country that fails keeps its stored values.
- **Failure handling**: timeouts, retries with back-off and `Retry-After`. Files are written only after validation, through a temporary file, so the last valid data survives. Lost history also blocks an update.
- **Revisions**: each run compares new values with the stored ones and logs changes to `data/revisions/`.
- **Deployment** is a separate workflow (`publish.yml`). It publishes new data after a successful update, and new website code only from the commit in `.github/website-version`.

- **Frontend**: reads the calculated fields from `data/processed` and `data/status.json` at build time and does not recalculate them. The one exception is the wages and prices section of the households page: the reader picks the pay and the base year, so the page calculates the changes and what pay can buy. New data needs a new `npm run build`. A new indicator also needs an entry in `web/src/lib/indicators.ts`; `npm test` in `web/` checks the match.

Built so far: the pipeline (Phase 2) and the website (Phase 3, awaiting review). The daily workflow (Phase 6) runs on GitHub.
