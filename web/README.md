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
| `/greek-economy/#indicators` | Overview, at the table |
| `/greek-economy/charts/`, `households/`, `recession/` | The other tabs |
| `/greek-economy/methodology/` | Sources and rules |
| `/greek-economy/real-gdp/` | One indicator: the ID with hyphens |
| `/greek-economy/real-gdp/#DE-IT` | The same, compared with Germany and Italy |

Each address is a real file, `dist/<view>/index.html`, written by `prerender.mjs` with its own text, title and description (`src/lib/pages.ts`). WordPress therefore does not have to route anything below the folder. Links are made with `href()` in `src/lib/navigation.ts`. The first addresses were hashes (`#real-gdp/DE-IT`, `#economy`); they still open the right view. The one-file version keeps hashes, because it has no folders.

`dist/sitemap.xml` lists all the addresses.

## Where things are

| File | Content |
|---|---|
| `data-summary.ts` | Build step. Puts headline values and recent history into `index.html` and the full series into `dist/data/`. Calculates nothing |
| `src/lib/data.ts` | Reads the summary, loads a full series when an indicator opens, detects late releases |
| `src/lib/navigation.ts` | Addresses, back links, scroll position, and choices that survive a visit to another view |
| `src/lib/about.ts` | "Τι σημαίνει αυτός ο δείκτης;", 60 to 100 words per indicator |
| `src/lib/countries.ts` | Countries the reader adds: names, order, colours. Data in `../data/processed/countries` |
| `src/lib/indicators.ts` | Greek names, titles, views, good or bad direction |
| `src/lib/export-pen.ts` | Draws the exported image as PNG or SVG |
| `src/lib/chart-data.ts`, `chart.ts` | What a chart shows, and how it is drawn |
| `src/components/` | `Page` frame, `Overview`, `Charts`, `Versus`, `Detail`, `Method`, `ChartPanel`, `Tip`, `ExportDialog` |
| `src/styles/` | Loaded in this order: `tokens`, `components`, `views`, `site` |
| `prerender.mjs` | Last step of the build. Writes the overview as text into `dist/index.html` |
| `public/` | Copied as is: share image, `.htaccess` |
| `tests/` | Run on the real data files |

A new indicator from the pipeline needs one entry in `src/lib/indicators.ts`. The design rules are in `../DESIGN.md`.
