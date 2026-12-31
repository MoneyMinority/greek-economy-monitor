# Web: Greek Economy Monitor

The website. React, TypeScript, Vite, Tailwind and ECharts. It reads only the files that the Python pipeline writes to `../data` and never calls Eurostat or the ECB.

## Run it (macOS)

Install Node.js 22 or newer from https://nodejs.org, then:

```sh
cd web
npm install
npm run dev            # http://localhost:5173, updates while you edit
npm test               # checks that the site shows what the pipeline calculated
npm run test:browser   # after a build: widths, links, filters and downloads in Chrome
npm run build          # dist/, ready for /greek-economy/
npm run preview        # shows dist/ at http://localhost:4173/greek-economy/
npm run build:single   # dist-single/index.html, one file that opens with a double click
```

Another folder on the server: `BASE_PATH=/other/ npm run build`. New data needs a new build.

## Addresses

| Address | View |
|---|---|
| `/greek-economy/` | Overview |
| `/greek-economy/households/`, `charts/` | The other tabs |
| `/greek-economy/recession/` | Hidden tab, opens the overview. `SHOW_RECESSION` in `src/lib/features.ts` brings it back |
| `/greek-economy/charts/#view=table&category=debt-external` | All indicators as a table, one topic. `?view=table` works too |
| `/greek-economy/households/#living-standards`, `#hardship` | Places inside a tab (`ANCHORS`) |
| `/greek-economy/methodology/` | Sources and rules |
| `/greek-economy/real-gdp/` | One indicator: the ID with hyphens |
| `/greek-economy/real-gdp/#countries=EL,DE,IT&range=20y` | The same with the reader's choices |
| `/greek-economy/households/#base=2015&compare=food` | Households from 2015, food next to pay |

Choices on an indicator page: `countries` (EL, EA, EU27 and EU codes, up to four besides Greece and the euro area), `range` (`1y`, `3y`, `5y`, `10y`, `20y`, `all`) or `from` and `to` (years), `view` (`yoy`, `yoy-3m`, `qoq`, `index`, `sum-12m`, `level`), `show=table`. They sit after `#`, so the server needs no rules. `src/lib/share.ts` writes and checks them; a part that makes no sense is dropped. A link without fixed years always shows the newest data.

Each address is a real file, `dist/<view>/index.html`, written by `prerender.mjs` with its own text, title and description (`src/lib/pages.ts`). WordPress therefore does not have to route anything below the folder. Links are made with `href()` in `src/lib/navigation.ts`. Older forms still open the right view: `/greek-economy/#real-gdp/DE-IT`, `#economy`, `#indicators` (the table, on the overview until 2026-12-30) and `/greek-economy/real-gdp/#DE-IT`. `/greek-economy/#real-gdp?countries=EL,DE` works too. The one-file version keeps hashes, because it has no folders.

`dist/sitemap.xml` lists all the addresses.

## Where things are

| File | Content |
|---|---|
| `data-summary.ts` | Build step. Puts headline values and recent history into `index.html` and the full series into `dist/data/`. Calculates nothing |
| `src/lib/data.ts` | Reads the summary, loads a full series when an indicator opens, detects late releases |
| `src/lib/navigation.ts` | Addresses, back links, scroll position, and choices that survive a visit to another view |
| `src/lib/share.ts` | Choices in shared links |
| `src/lib/households.ts` | Pay and prices from any base year |
| `src/lib/about.ts` | "Τι σημαίνει αυτός ο δείκτης;", 60 to 100 words per indicator |
| `src/content/changes.json` | "Ιστορικό αλλαγών και διορθώσεων", see below |
| `src/lib/countries.ts` | Countries the reader adds: names, order, colours. Data in `../data/processed/countries` |
| `src/lib/indicators.ts` | Greek names, titles, views, good or bad direction |
| `src/lib/export-pen.ts` | Draws the exported image as PNG or SVG |
| `src/lib/chart-data.ts`, `chart.ts` | What a chart shows, and how it is drawn |
| `src/components/` | `Page` frame, `Overview`, `Charts`, `Versus`, `Detail`, `Method`, `ChartPanel`, `Tip`, `ExportDialog` |
| `src/styles/` | Loaded in this order: `tokens`, `components`, `views`, `site` |
| `prerender.mjs` | Last step of the build. Writes the overview as text into `dist/index.html` |
| `pictures.mjs`, `src/lib/share-card.ts` | Share picture of every indicator, `dist/<view>/share.png`, drawn with Chrome at every build. Without Chrome the build goes on and the pages keep the general picture |
| `public/` | Copied as is: share image, `.htaccess` |
| `tests/` | Run on the real data files |

## Adding a change or a correction

Copy one block in `src/content/changes.json` and fill it in: `date` (`2026-12-30`, the day it goes live), `title`, `what`, `why` and `indicators` (IDs from the registry, or `[]`). The page sorts by date, newest first. `npm test` checks the file. Write down changes in method, sources or presentation and corrections of wrong figures, not regular data updates.

A new indicator from the pipeline needs one entry in `src/lib/indicators.ts`. The design rules are in `../DESIGN.md`.
