# Project plan

| Phase | Content | Status |
|---|---|---|
| 1 | Verify official sources for the 15 indicators | Done |
| 2 | Pipeline for the first five indicators: transformations, revision log | Done. The code runs for all 15; the growth rates of the first five were checked in detail |
| 3 | Interactive dashboard, in `web/` | Built, waiting for the owner's review. Live since 2026-12-29 |
| 4 | All 15 indicators | Done, all checked against a second source |
| 5 | Country comparison, chart export | Built, waiting for the owner's review |
| 6 | Automated updates | Done. First run on GitHub on 2026-12-29: all steps passed and the data were committed |
| 7 | Deployment documentation | Done, first upload on 2026-12-29. New data are published automatically |
| 8 | Households, tourism, housing | Seven indicators live since 2026-12-29: wages, house prices, tourist nights, real disposable income, saving rate, current account, spread |
| 9 | Recession monitor, after historical backtesting | Backtest done, see `research/recession/`: no early warning is supported. The page "Κίνδυνος ύφεσης" ranks 15 indicators by how clearly they showed past recessions, without a forecast. On a branch, waiting for the owner's approval |

First five: real GDP, unemployment, HICP inflation, industrial production, retail sales volume.

## Working choices the owner can still change

1. Employment: national accounts (from 1995), not the Labour Force Survey (from 2009).
2. Building permits: number of new dwellings, not the floor area of all buildings.
3. Youth unemployment: 3-month average next to the monthly value.
4. Tourism: nights spent, not travel receipts.
