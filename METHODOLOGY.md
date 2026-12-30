# Methodology

## Calculations

- Yoy, quarterly: `value / value 4 quarters earlier - 1`. Monthly: 12 months earlier.
- HICP indicators store the published annual rate. A change between two months is in percentage points.
- Industrial production, retail sales and wages: yoy from CA, levels and mom from SCA.
- The headline growth of building permits and of tourist nights is the yoy change of the 3-month average.
- Index 100 is the average of 2021. It needs the complete year.
- Lags follow the calendar, not the position in the list, so a missing month never shifts a comparison.
- The headline change is the difference of the two rounded values, so the numbers on screen add up.
- Rolling averages need every month in the window. A gap gives no value.

## Euro area

Tourist nights have no euro area total. Only the EU total exists, in the country file; it must be labelled as EU.

EA21 (fixed membership, with Bulgaria) is used where Eurostat back-calculates it. HICP and the 10-year yield use EA, the official aggregate with changing membership.

## Known breaks and exceptions

- Greek unemployment: break at 2009-01 (Eurostat flag `b`).
- Greek 10-year yield: no value for 2015-07 (market closed).
- HICP: from January 2026 only ECOICOP version 2 is updated. In the back series the Greek all-items and core rates differ from the archived ones by at most 0.1 pp. Food differs by up to 0.9 pp in 1997-1998.
- Greek building permits: spike in 2005-12, present in the unadjusted data and in floor area.
- Greek employment is SA and the euro area is SCA, because Eurostat has no Greek SCA series for this concept. Eurostat's press releases compute the change from a year ago from data without seasonal adjustment, so they can differ by 0.1 points (2026-Q3: 0.6% there, 0.7% here, both Eurostat values).

## GDP per capita in PPS

- `gdp_per_capita_pps` is the volume index of GDP per capita in purchasing power standards, EU27 (2020 composition) = 100: `prc_ppp_ind_1`, `indic_ppp=VI_PPS_EU27_2020_HAB`, `ppp_cat18=GDP`, yearly since 1995. `tec00114` has the same numbers for the last twelve years only (checked by `gem.crosscheck`).
- The base is always the EU, also when the reader adds countries. The euro area is not shown.
- Whole numbers, as published. The change between two years is in index points.
- Not used: GDP per capita in euro or dollars, price level indices. `nama_10_pc` gives a similar ratio with one decimal, recalculated with every national accounts release, so it can differ (Greece 2025: 69.6 there, 71 here).
- Eurostat says that purchasing power parities compare places better than years, but that following the index of total GDP over time makes sense. The last two years are provisional; new results come in June and December.

## Actual individual consumption in PPS

- `actual_individual_consumption`: the same dataset, unit and base as GDP per capita (`prc_ppp_ind_1`, `VI_PPS_EU27_2020_HAB`), with `ppp_cat18=A01`. That is why the two can share a chart. What households consume, whoever pays for it.
- `prc_ppp_ind` (COICOP 1999) is the predecessor. It was last updated in July 2025 and ends in 2024. Greek values differ by up to 2 points (2022: 78 there, 80 here), so the two are never joined.
- `gem.crosscheck` recalculates the index from real expenditure per head in PPS. That is published in hundreds, so differences that the rounding explains are accepted.

## Income from the survey EU-SILC

| Indicator | Dataset and filters |
|---|---|
| `median_income` | `ilc_di03`, `statinfo=MED_EI`, `age=TOTAL`, `sex=T`, `unit=EUR` |
| `income_inequality` | `ilc_di12`, `statinfo=GINI_HND`, `age=TOTAL` |
| `poverty_risk` | `ilc_peps01n`, `age=TOTAL`, `sex=T`, `unit=PC` |

- **Year.** Eurostat dates the data by the year of the survey. For every country income refers to the calendar year before it (Ireland until 2019: the twelve months before the interview). The site writes "έρευνα 2025" and says under the chart that incomes are of the year before.
- **Median income** is per equivalent adult, after taxes and transfers, in current euro. It is not comparable with `real_income`: that one is real, per head, quarterly and from national accounts. The difference of the two measures nothing, so they never share an axis.
- Values start in 2003, the first year of EU-SILC in Greece. Older ones come from another survey (ECHP), 2002 is missing and 2003 has a break flag.
- **Gini** is a number from 0 to 100. Changes are in index points and carry no colour: a lower value does not mean that people are better off.
- **AROPE** follows the definition of the EU target for 2030 and starts in 2015. The older definition (`ilc_peps01`) is another concept and is never joined to it. The poverty threshold is 60% of the national median equivalised disposable income.
- Euro area: EA21, the official aggregate, from 2014 (AROPE 2015). The aggregate with changing membership goes back to 2005 but mixes different groups of countries, so it is not used to make the line longer.
- **Eurostat disagrees with itself once:** `sdg_01_10` gives 21.9 for the euro area (EA21) AROPE in 2019, `ilc_peps01n` and `tepsr_lm410` give 21.0. Persons at risk added up over the 21 countries and divided by the population give 21.0 (checked 2026-12-30).
- Breaks flagged by Eurostat for other countries (Germany 2020, France 2020 and 2022 and others) are listed under the chart when the reader adds the country.

## Wages, house prices, tourist nights

- **Wages** ("Ωρομίσθιο") are the labour cost index, component wages and salaries (D11), not total labour cost. Eurostat describes the data as average hourly costs, gross and without employers' contributions, so "μέσο μικτό ωρομίσθιο" fits the *change*. It is an index: never show it as an amount in euro. Not adjusted for inflation. ELSTAT headlines often use the unadjusted index, so they can differ by a few tenths.
- **House prices**: Eurostat has no Greek index. Greece is the Bank of Greece index of apartments, based on bank valuations. The euro area and the other countries are the Eurostat index of all dwellings, based on transactions. The two are close in purpose but not the same, and the page must say so. Rejected: the ECB estimate for Greece under the Eurostat code (status E), and the ECB compilation before 2006 (private source).
- **Tourist nights** exclude homes let through platforms. No Greek value for 2020-03 and 2020-12. Rejected as the main tourism figure: travel receipts (`bop_c6_q`), because they are quarterly, a quarter behind, and 2026-Q1 jumps by 74% for a reason not yet explained.
- On the overview each row uses the newest period that Greece and the other area share, not older than a year. Elsewhere the country comparison uses the newest Greek period that at least half of the areas have published. Greek house prices come out about a month before the others.

## Household income and saving, current account, spread

- **Real disposable income per capita** and the **saving rate**: Eurostat quarterly sector accounts, seasonally adjusted. The Greek values since 2024 are provisional and jump between quarters. ELSTAT headlines use the unadjusted saving rate (2026-Q2: -4.0%, adjusted -2.1%). Sixteen other EU countries have quarterly data; Bulgaria and Cyprus do not.
- **Current account**: calculated here as the balance of the last four quarters in % of GDP of the same quarters. Single quarters are too seasonal.
- **Spread**: calculated here as the monthly average 10-year yield minus the German one, in percentage points. The euro area figure is the official average yield minus the German one.

## Households: wages and prices since a base year

`data/households/costs.json` holds six quarterly indices for Greece, average of 2021 = 100: wages and house prices (the indicators above), all prices, food, actual rents (CP041) and household energy (CP045: electricity, gas, heating oil and other fuels, not car fuel) from the HICP.

- The series start in 2006, the first year that all six have. In 2021 pay was still below 2009 (per hour by about 12%, per full-time employee by 24%), so a chart that starts there hides the fall during the debt crisis. The jump of hourly pay in 2008-Q4 (9%) is in the published data. The reader picks the base year; 2021 is the default, by the owner's choice.
- A quarter is the average of its three months. Change = newest quarter that all six have / average of the four quarters of the base year - 1, from the indices with six decimals, rounded only on screen. The chart shows each quarter / that average * 100. The page calculates this (`web/src/lib/households.ts`); for 2021 a test compares it with `change`, which the pipeline writes.
- The reader also picks the pay. **Yearly pay** (default): Eurostat `nama_10_fte`, average full-time adjusted salary per employee, `geo=EL`, `unit=EUR`, gross, whole economy. **Hourly pay**: labour cost index, wages and salaries (D11), by quarter as above. Everything in the section then covers the same period.
- With yearly pay every series is yearly (`annual` in the file) up to the newest whole year that all of them have. Prices: Eurostat's yearly average index `prc_hicp_ainr`, `unit=INX_A_AVG`; the pipeline stops if it differs by more than 0.2% from the mean of the months. House prices and hourly pay: mean of the four quarters. Never an average of growth rates, a December value or an incomplete year.
- **What pay can buy** = ((1 + change of pay) / (1 + change of all prices) - 1) * 100, from unrounded changes over the same period, whichever price the chart shows. It is not the difference of the two changes. 2009 to 2025, yearly pay: -11.4%, prices +29.5%, result -31.6%. 2021 to 2025: +17.2%, +20.6%, -2.9% (rounded inputs would give -2.8%).
- Base years: whole years from 2006 to the year before the newest period. A price without four quarters in the base year shows "–", never another base.
- Hourly pay is seasonally adjusted, prices are not, because Eurostat publishes no adjusted Greek HICP. In 2015-2019 and 2023-2025 the seasonal part of a quarter was at most about 1.1% for all prices, 1.4% for energy and 0.3% for food and rents. Differences of one or two points between bars mean nothing.
- Energy prices already rose sharply in the last quarter of 2021, so the base year contains part of the crisis.
- Rents are what sitting and new tenants pay on average, not the asking price of new contracts.
- **The answer to "did wages beat prices?" depends on the measure.** Pay per hour (labour cost index) rose 26.8% from 2021 to 2025, prices 20.6%, but the average annual pay of a full-time employee (`nama_10_fte`) only 17.2%. The two have different sources and coverage; the reason for the gap has not been established. `full_time_pay` in the file holds the second measure. The reader switches between the two, and a closed section shows both over the same whole years. With 2009 as the base the two even differ in sign up to 2025: +12.2% per hour, -11.4% per year.
- Wages are gross pay per hour, an average for the economy. The comparison does not describe a particular household.

## Households: difficulties

`data/households/hardship.json`, from the yearly survey EU-SILC (Eurostat; in Greece run by ELSTAT). Share of people, not of households. The year is the survey year; income refers to the year before.

| Series | Meaning |
|---|---|
| `housing_overburden` | Housing costs, net of allowances, above 40% of disposable income |
| `utility_arrears` | The household was late with a utility bill in the last 12 months because of money |
| `unexpected_expense` | The household could not cover an unexpected necessary expense from its own resources. The amount is about one month of the national poverty threshold: in Greece about 480 euro in 2024 and 500 in 2025 |
| `no_holiday` | The household cannot afford one week of holiday away from home a year |

- Checked by hand on 2026-12-29: the Greek values for 2025 (26.4, 31.9, 50.5, 46.6) equal ELSTAT's release of 19 March 2026.
- **`unexpected_expense` in Greece rose from 43.9 to 50.5 in 2025.** Eurostat and ELSTAT publish the same value without a break flag. The amount in the question rose only from 480 to 500 euro. Among people at risk of poverty the share went from 82.2 to 99.9, and among households with children from 41.2 to 53.8, which is unusual for one year. Neither source explains it. Show the level; do not present the rise as an established worsening.
- The euro area is EA21 and starts in 2014, the EU in 2010. Greek values start in 2003 or 2004. The history that opens below each row is this same file from the first year on. Eurostat flags no break in the Greek or euro area values (2026-12-30); if it does, the page names the years.

## Recession page

`data/recession/monitor.json`. The page describes the present and predicts nothing: a backtest (`research/recession/`) found no reliable early warning for Greece. It starts from a published list of 21 US indicators, keeps the 11 that have Greek data and meaning for Greece, and adds the spread, bank loans and economic sentiment.

- The three groups (leading signs, real economy, financial conditions) and the order carry no meaning about predictive power. "Leading" is the usual name for surveys and permits; the backtest found no reliable early warning in Greece.
- **Left out after testing**, with the AUC in % of recession against calm months since 2004 (50 = coin toss): the euro area yield curve (32), the two-year change of the ECB rate (38) and weekly hours in manufacturing (19, from 2008). Tourist nights (65) follow their own course and are on their own page. A Greek yield curve only repeats `bond_spread` (correlation 0.99).
- **Recession dates** are our own calculation, because Greece has no official ones: the Harding-Pagan (2002) rules on quarterly real GDP. They can move when GDP is revised. The fall of 2014 to 2016 (1.3%) is the least certain.

| Series | Definition |
|---|---|
| `financial_stress` | ECB, Country-Level Index of Financial Stress, 0 to 1 |
| `lending_standards` | ECB bank lending survey, overall credit standards for firms, past three months: banks that tightened minus banks that eased, in %. Few Greek banks answer, so it moves in steps |
| `credit_growth` | ECB, annual growth of loans to the euro area private sector by banks in Greece |
| `unemployment_rise` | 3-month average of the unemployment rate minus the lowest such average of the 12 months before (the gap of the Sahm rule). The US threshold of 0.5 gave false alarms in Greece, so it is not shown |
| `profits` | Gross operating surplus of non-financial corporations, change over a year, in current prices |

- Differences from the US list: real income includes transfers and is per person, employment comes from national accounts.
- Not covered, because no suitable Greek series was found at Eurostat or the ECB: 10-year minus 2-year curve, initial jobless claims, sales of new and existing homes, temporary employment, regional diffusion, money supply. This was not an exhaustive search of national sources.

## Validation

Order, duplicates, gaps, frequency, plausible range and presence of every expected series. Before replacing a file the pipeline also checks that the latest period did not go back and that at most 5% of the stored periods disappeared. A last move larger than any earlier one gives a warning, not a failure.

## Comparison with a second source

`python -m gem.crosscheck` runs these on the whole history. On 2026-12-29 no value differed by more than 0.1, which is rounding.

| Indicators | Compared with |
|---|---|
| Real GDP, industrial production, retail sales, employment | Growth rates published by Eurostat, also for the other EU countries |
| Wages | Growth rates published by Eurostat. The index is published with one decimal, so for other countries with a very low index around 2000 differences that this rounding explains are accepted |
| House prices | Euro area and other countries: annual rate published by Eurostat. Greece: the ECB's own compilation of the same data |
| Tourist nights | Residents plus non-residents, and the sum of the three kinds of accommodation |
| Real income, saving rate | Published quarterly change; the Greek saving rate recomputed from saving and income in euro |
| Actual individual consumption | Recalculated from real expenditure per head |
| Median income | The median in `ilc_di04` (by type of household), in thousands of euro; the two differ by a few euros |
| Gini, AROPE | `tessi190`, `tepsr_lm410` |
| Current account | Fourth quarters against the annual ratio of Eurostat, all countries; euro area against the ECB ratio |
| Spread | Recomputed from ECB yields |
| Recession page: rise of unemployment | Recomputed from the ECB series |
| HICP, core, food | Rate recomputed from the price index |
| Building permits | Monthly change published by Eurostat. Eurostat publishes no yoy for the adjusted series |
| Unemployment, youth unemployment, 10-year yield, Greek debt | The same series at the ECB |
| Consumer confidence | A second Eurostat dataset |
| ECB deposit rate | The daily ECB series |

The ECB mostly republishes the same national data, so agreement with it proves correct retrieval, not that the statistic itself is right.

Done once by hand on 2026-12-29:

- Economic sentiment and consumer confidence match the DG ECFIN source file from 1985 on (one 0.1 difference). Sentiment before 1985 is not in that file.
- Greek debt recomputed from debt in euro and the latest nominal GDP gives a lower ratio from 2023 Q3 on, by 0.9 points in 2026 Q2 (139.9 instead of 140.8), and by up to 2.1 points in 2000-2001. The debt dataset is older than the GDP dataset, so the likely reason is a later GDP revision. The site shows the official 140.8. Expect a revision at the next release.

## Other EU countries

- Values start in 2000. Growth rates use earlier data where it exists.
- Same definition and seasonal adjustment as for Greece. For employment SCA is used where it exists, otherwise SA, as for Greece. Each country records which one.
- For Germany and the Netherlands Eurostat publishes the trend of unemployment instead of the seasonally adjusted rate.
- Building permits: Eurostat has this series for 12 of the 26 other countries. The rest are left out, not replaced.
- Breaks and definition differences flagged by Eurostat are listed per country. Core inflation has breaks at 2017-01 and 2018-01 in every country, Greece included.
- The ECB rate is common and has no country file.

## Overdue data

A series is overdue when the next period should have been out: end of that period + usual lag + 7 days of grace. Quarterly data are therefore not flagged between releases. The lags are estimates.
