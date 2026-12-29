# Can official data warn of a Greek recession?

Research for Phase 9, 2026-12-29. The dating rules moved to `pipeline/gem/dating.py`; nothing else here is used by the website or the daily update.

**Answer: no early warning can be supported by the evidence. Some series do describe a recession while it is under way.**

    pip install numpy requests
    python fetch.py        # inputs from Eurostat and the ECB, into cache/
    python backtest.py     # main results
    python robustness.py   # chance, combinations, vintages
    python ranking.py      # order of the indicators on the website
    (cd ../../pipeline && python -m pytest tests/test_dating.py)   # the dating rules, now in gem/dating.py

Results of 2026-12-29: `out_backtest.txt`, `out_robustness.txt`. Inputs are revised, so later runs differ slightly.

## Design

- **Recessions**: Harding-Pagan (BBQ) rules on quarterly real GDP. Greece has no official dating committee. Result: 1995-Q4 to 1996-Q2 (-0.2%), 2007-Q2 to 2013-Q1 (-28.2%), 2014-Q3 to 2016-Q2 (-1.3%), 2019-Q2 to 2020-Q2 (-16.0%), peak to trough. The first and third are shallow and depend on revisions.
- **Other countries**: 25 EU countries, 113 recessions. Ireland is left out because multinationals distort its GDP. The recessions come in a few common waves, so 113 is not 113 independent cases.
- **Publication delay**: each indicator is shifted by its lag in the registry, rounded up to whole months. The lags for loans (30 days) and lending standards (45 days) are assumptions.
- **Two questions**: does a recession start within 12 (or 6) months, and is one under way now.
- **Score**: AUC. The chance that a randomly chosen "bad" month ranks worse than a randomly chosen calm month. 0.5 is a coin toss, below 0.5 is worse than one.
- **No invented thresholds**: every threshold is learned from the other countries without Greece, then applied to Greece. The one fixed number is the US Sahm threshold of 0.5, tested separately.

## Findings

1. **No early warning.** No indicator beats chance in Greece at 12 months: circular-shift p-values are 0.20 or higher. In the other countries the best AUC is 0.65 (permits).
2. **Permits only look good.** Greek AUC 0.65 falls to 0.52 without the months affected by the jump of permits in December 2005. The likely cause is law 3427/2005, which introduced VAT on new buildings.
3. **The yield curve fails.** For Greece the 10-year yield carries default risk, so the curve was steep in the worst years. AUC 0.37.
4. **Combining does not help.** A logit trained on the other countries scores 0.29 in Greece at 12 months, and its probabilities are worse than a constant (Brier 0.176 against 0.154).
5. **Describing the present works better.** Economic sentiment 0.82, industrial production 0.81, permits 0.80, spread 0.77, retail sales 0.76. The threshold still gave signals in 14% (sentiment) to 47% (retail) of calm months.
6. **It comes late.** With the threshold from other countries, sentiment first signalled in 2008-11, 16 months after the peak as dated today, and in 2020-05.
7. **The start is only known afterwards.** Quarterly growth of Greek GDP:

| | 2007-Q3 | 2007-Q4 | 2008-Q1 | 2008-Q2 | 2008-Q3 | 2008-Q4 |
|---|---|---|---|---|---|---|
| Eurostat, [September 2008](https://ec.europa.eu/eurostat/documents/portlet_file_entry/2995521/2-03092008-BP-EN.PDF.pdf/e87cbc1f-9745-4a9d-83f0-cc829af7186f) | 0.9 | 0.7 | 1.1 | 0.8 | | |
| Eurostat, [March 2009](https://nens.it/sites/default/files/EUROSTAT.2-05032009-EN-AP.pdf) | | | 0.8 | 1.1 | 0.5 | 0.3 |
| Today | -0.5 | -1.1 | 1.4 | -0.9 | 0.0 | -0.7 |

8. **The Sahm rule** with the US threshold gives four false alarms in Greece since 1999 (1999, 2004, 2023, 2024). A fifth, in May to July 2026, is too recent to judge.

## Correction, 2026-12-29

The first version read the wrong series for lending standards: the impact of bank competition (`BC`) instead of the overall change (`O`). With the right one the AUC is 0.40 for a warning (was 0.47) and 0.73 for the present (was 0.71). The conclusions did not change. The pipeline now checks the official title of every ECB series on the recession page.

## Limits

- Four Greek episodes, one of them a pandemic. No method can be validated on that.
- Indicators are today's revised values. Vintages were checked only for industrial production from 2014 on (mean absolute revision 1.0 pp, opposite sign in 6% of months) and for unemployment. Real performance was therefore no better than shown.
- Thirteen indicators were tried. At the 5% level one false success in twenty is expected.
- Tourism receipts (2008 on) were not tested: too few recessions. The 10Y-2Y curve was not tested either: no long official Greek 2-year series was found in the sources used.
- The 3-month rate is Euribor, so the curve starts when each country joined the euro.

Related work: KEPE papers by E. Tsouma ([No. 114](https://www.kepe.gr/en/research/recent-publications/discussion-papers/114-e-tsouma-predicting-growth-and-recessions-using-leading-indicators-evidence-from-greece-2010/), 2000-2010, one recession) report satisfactory leading properties for a composite indicator. That sample holds a single recession and was not reproduced here.
