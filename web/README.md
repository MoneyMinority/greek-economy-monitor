# Web: Greek Economy Monitor

The website. React, TypeScript, Vite, Tailwind and ECharts. It reads only the files that the Python pipeline writes to `../data` and never calls Eurostat or the ECB.

## Run it (macOS)

Install Node.js 22 or newer from https://nodejs.org, then:

```sh
cd web
npm install
npm run dev            # http://localhost:5173, updates while you edit
npm test               # checks that the site shows what the pipeline calculated
npm run build          # dist/, ready for /greek-economy/
npm run preview        # shows dist/ at http://localhost:4173/greek-economy/
npm run build:single   # dist-single/index.html, one file that opens with a double click
```

Another folder on the server: `BASE_PATH=/other/ npm run build`. New data needs a new build.

## Addresses

| Address | View |
|---|---|
| `/greek-economy/` | Overview |
| `/greek-economy/#economy` | All charts by topic |
| `/greek-economy/#real-gdp` | One indicator: the ID with hyphens |
| `/greek-economy/#real-gdp/DE-IT` | The same, compared with Germany and Italy |

They are hashes so that WordPress does not have to route anything below the folder.

## Where things are

| File | Content |
|---|---|
| `data-summary.ts` | Build step. Picks headline values and recent history for the first screen. Calculates nothing |
| `src/lib/data.ts` | Reads the summary, loads a full series when an indicator opens, detects late releases |
| `src/lib/countries.ts` | Countries the reader adds: names, order, colours. Data in `../data/processed/countries` |
| `src/lib/indicators.ts` | Greek names, titles, views, good or bad direction |
| `src/lib/export-pen.ts` | Draws the exported image as PNG or SVG |
| `src/lib/chart-data.ts`, `chart.ts` | What a chart shows, and how it is drawn |
| `src/components/` | `Page` frame, `Overview`, `Economy`, `Detail`, `ChartPanel`, `ExportDialog` |
| `src/styles/` | Loaded in this order: `tokens`, `components`, `data-lab`, `layout`, `views` |
| `prerender.mjs` | Last step of the build. Writes the overview as text into `dist/index.html` |
| `public/` | Copied as is: share image, `.htaccess` |
| `tests/` | Run on the real data files |

A new indicator from the pipeline needs one entry in `src/lib/indicators.ts`. The design rules are in `../DESIGN.md`.
