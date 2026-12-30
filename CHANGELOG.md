# Changelog

## 2026-12-30, recession material hidden

- The tab "Κίνδυνος ύφεσης" and the leading indicators on the overview are off, by one switch: `SHOW_RECESSION` in `web/src/lib/features.ts`. Code, tests and daily data stay.
- `/recession/` and `#recession` open the overview. The address is out of the sitemap, and its page names the overview as canonical.

## 2026-12-30, third phase

- Overview rebuilt: households, distance from the EU average, five new rows against the euro area or a country, debt and external balance, leading indicators. Every section ends with one link.
- Tabs in the order Επισκόπηση, Νοικοκυριά, 27 Δείκτες, Κίνδυνος ύφεσης.
- The table of all indicators moved from the overview to `/charts/`, next to the charts, with one search and one topic filter for both. `#indicators` still opens it.
- `hardship.json` has all EU countries, so that the country select has values for unexpected expenses and housing costs.
- Links to places inside "Νοικοκυριά": `#living-standards`, `#hardship`. The tab still opens at 2021.
- Plainer Greek across the site: names such as "Τράπεζες και αγορές", explanations with fewer technical terms, one name for the same figure on every tab. Definitions, codes and values are unchanged.
- Overview: the pay chart names its base year, the spread axis has its unit.

## 2026-12-30, second phase

- Four new indicators, 27 in all: median disposable income (`median_income`), actual individual consumption in PPS (`actual_individual_consumption`), Gini coefficient (`income_inequality`), risk of poverty or social exclusion (`poverty_risk`).
- Households: five sections. Real or median income by choice, a chart of GDP and consumption per head with EU = 100, Gini and AROPE, and a yearly history behind each of the four difficulties.
- Methodology: how indicators are chosen, why the euro area, a table of formulas, who is behind the Data Lab, a list of changes (`web/src/content/changes.json`).
- Footer: a mail link for errors, with the address of the page filled in.
- Yearly indicators keep the marks of the source (provisional, estimated, break) and name them under the chart.

## 2026-12-30, first phase

- Households: yearly or hourly pay, yearly pay first; the comparison still opens at 2021. With yearly pay all series are yearly. The opening adds what pay can buy after inflation.
- New indicator, the 23rd: GDP per capita in PPS, EU = 100 (`gdp_per_capita_pps`). The pipeline and charts now know yearly data.
- Overview: the GDP statement says "higher" or "lower" growth, not "better" or "worse"; "Το ποσοστό ανεργίας".
- Links to the households section name the pay. Older links mean hourly pay, as before.
- `costs.json` has `annual`.

## 2026-12-30, fifteen changes

- Overview: four figures instead of eight, each one link. The comparison has six rows and its explanation is behind an ⓘ.
- Charts: topic filter. Households: new title, shorter opening, base year of the reader's choice, yearly pay in a closed section.
- Recession page: new opening, three groups, "Ανεργία σε σχέση με το χαμηλό 12μήνου".
- "Ωρομίσθιο" for pay per hour, compact dates everywhere, short tab names on phones.
- Links keep countries, range, own years, unit, table, base year and chosen price. All older links still work.
- `data/households/costs.json` has six decimals instead of two.
- `npm run test:browser` checks widths, links, filters and downloads in Chrome.

## 2026-12-29, addresses

- Every tab and indicator has its own address (`/greek-economy/wages/`), as a real file with its own title, description and text for search engines and shared links. Old `#` links still open the right view.
- `sitemap.xml` with all the addresses.
- Share picture and text no longer give the number of indicators.

## 2026-12-29, recession page

- New tab "Κίνδυνος ύφεσης": 14 Greek indicators in one list, each with a chart next to past recessions and a note that they do not predict one. No threshold, score or probability.
- `data/recession/monitor.json`, refreshed daily: recession dates from GDP, financial stress, lending standards, bank loans, rise of unemployment and company profits.
- `research/recession/`: the backtest behind the note.

## 2026-12-29, households page

- New tab "Νοικοκυριά": what rose since 2021 next to hourly pay, one chart for the chosen price, real income and saving. Hourly and yearly pay are always given together, because they point in different directions.
- `data/households/costs.json`: wages, prices, food, rents, energy and house prices on one base, from 2006.
- `data/households/hardship.json`: housing costs, unpaid bills, unexpected expenses and holidays, from EU-SILC.

## 2026-12-29, seven new indicators

- Household income, saving rate, current account and bond spread: 22 indicators. The overview has eight figures, and the comparison with the euro area holds only indicators that appear nowhere above it. The tab carries the number of indicators.
- Tourism opens as a 12-month total, because its growth rates in 2020 and 2021 flatten everything else.
- Wages, house prices and tourist nights.
- Real disposable income per capita, household saving rate, current account and the Greek-German spread. The last two are calculated from two published series (registry field `computed`).
- ECB queries with one series per area, another source for the other countries, 12-month sum, one validation message per gap.
- The country comparison goes back one period when most countries have not published yet.

## Unreleased, plainer words

- "σε σχέση με πέρυσι" instead of "ετήσια μεταβολή", and quarters written as their months, on every page, chart and export. The methodology explains both.

## 2026-12-29, simpler website

- Shorter header, simpler table, charts with their extra controls behind "Περισσότερα", links from the four figures.
- The comparison with the euro area can use another EU country, chosen in its title. A section per indicator on what it means, a methodology view, one range for all charts of the collection.
- Fixed: charts failed to load in a page that was open while an update was published. Data now has stable addresses.
- Fixed: going back lost the scroll position and the filters.
- Fixed: late releases of industrial production and retail sales were never flagged on the site.

## 2026-12-29, Phase 7

- First upload to https://moneyminority.com/greek-economy/.
- Upload package for `/greek-economy/`: pre-rendered overview, share image, caching rules.
- `DEPLOYMENT.md`: static folder or plugin, conflicts with WordPress, checks, undo.

## 2026-12-29, Phases 4 to 6

- Data for the other 26 EU countries and the EU, for 14 indicators.
- `gem.crosscheck` covers 14 of the 15 indicators and growth rates in the other countries.
- GitHub Actions: daily data update and tests.
- ECB rate: dates on which the deposit rate did not change no longer count as a change.
- Python packages pinned to exact versions.

## 2026-12-29, Phase 3

- Website built in `web/` on the pipeline data, awaiting the owner's review. Not deployed.

## 2026-12-29, Phase 2

- `gem.update` replaces `gem.verify`. It adds derived series, headline values, revision log, overdue dates, `data/status.json` and an update report.
- `gem.crosscheck` compares our growth rates with Eurostat's.
- Existing fields in `data/processed` are unchanged, except the contents of `transformations`: `change_pp` and `change_points` became `change`, and `change_1y` and `yoy_pct_avg3` were added.
- Survey lag raised from 3 to 10 days.
- Reports are now `reports/last_update.*`. `reports/verification.*` stays as the Phase 1 record.

## 2026-12-29, Phase 1

- Registry with 15 indicators and verified Eurostat and ECB queries.
- Pipeline: fetch, validate, store, report. Tests for parsers, validation and failure handling.
- Initial architecture, plan, data dictionary, methodology and deployment outline.
