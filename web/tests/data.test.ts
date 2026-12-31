/** The site must show exactly what the pipeline calculated. Runs on the real files in ../data. */
import { beforeAll, describe, expect, it } from "vitest";
import { chartSeries } from "../src/lib/chart-data";
import { clip, historicRange, info, isOverdue, lastPoint, load, loadCountries, markText, series, toPoints, type Geo } from "../src/lib/data";
import { readFileSync } from "node:fs";
import { addCountry, chosen, colourKey, COUNTRY_NAME, geoName, removeCountry, setCountries } from "../src/lib/countries";
import { figure, num, period, signed, value, when } from "../src/lib/format";
import { bySlug, byId, chartView, GROUPS, inCategory, INDICATORS, PRESETS, slug } from "../src/lib/indicators";
import { sharesOf } from "../data-summary";
import type { HardshipFile, Transformation } from "../src/lib/types";
import { headline } from "../src/components/Figures";
import { DEBT, growthNextTo, HOUSEHOLDS, inflationNextTo, LEADING, LEADS, PAY_BASE, statement } from "../src/components/Overview";
import { comparable, pair, VERSUS, versusRow } from "../src/components/Versus";
import { longUnit, pace } from "../src/components/Figures";
import { barEnd, bases, changeSince, convergence, fromAverage, COSTS, costs, DEFAULT_PAY, defaultBase, HARDSHIPS, hardship, history, lastPeriod, line, opening, PAY, realChange, realLine, yearly, type Pay } from "../src/lib/households";
import { judge, judgePrices, marks } from "../src/lib/comparison";
import { ABOUT } from "../src/lib/about";
import { href, readAddress, VIEWS } from "../src/lib/navigation";
import { SHOW_RECESSION } from "../src/lib/features";
import { parseParams, readChart, writeChart, writeParams, type ChartState, type Params } from "../src/lib/share";
import { pageOf, reportMail } from "../src/lib/pages";
import { shareCard } from "../src/lib/share-card";
import { CHANGES, FORMULAS } from "../src/components/Method";
import { episodes, RECESSIONS, RISK_GROUPS, ROWS as rows, shown } from "../src/lib/recession";

const GEOS: Geo[] = ["EL", "EA"];

describe("summary, before the full file loads", () => {
  it("has every indicator", () => expect(INDICATORS.filter((i) => !info(i.id))).toEqual([]));
  it.each(INDICATORS.map((i) => [i.id, i] as const))("%s: headline agrees with the pipeline", (id, ind) => {
    const f = info(id)!;
    expect(ind.views[0].view).toBe(f.headline);
    for (const v of ind.views) expect(f.transformations).toContain(v.view);
    for (const g of GEOS) {
      const h = f.headline_values[g];
      if (!h) continue;
      const last = lastPoint(series(id, g, f.headline))!;
      expect(last.p).toBe(h.period);
      expect(Math.abs(last.v! - h.value)).toBeLessThanOrEqual(0.5 * 10 ** -ind.views[0].decimals + 1e-9);
      if (h.previous != null) expect(h.value - h.previous).toBeCloseTo(h.change!, 6);
    }
  });
  it("compares growth with the euro area without judging it", () => {
    const say = (el: number, ea: number) => growthNextTo(el, ea, (v) => `${v.toFixed(1).replace(".", ",").replace("-", "−")}%`);
    expect(say(2, 1.3)).toBe("Υψηλότερος ρυθμός από την Ευρωζώνη, όπου η μεταβολή είναι 1,3%.");
    expect(say(1, 1.3)).toMatch(/^Χαμηλότερος ρυθμός από την Ευρωζώνη, όπου/); expect(say(1.3, 1.3)).toMatch(/^Ίδιος ρυθμός με την Ευρωζώνη, όπου/); expect(say(0, 1.3)).toMatch(/^Χαμηλότερος ρυθμός από/);
    expect(say(-1, -1.3)).toBe("Μικρότερη μείωση από την Ευρωζώνη, όπου το ΑΕΠ μειώθηκε κατά 1,3%."); expect(say(-2, -1.3)).toMatch(/^Μεγαλύτερη μείωση από/); expect(say(-1.3, -1.3)).toMatch(/^Ίδια μείωση με/);
    expect(say(2, -1.3)).toBe("Η Ευρωζώνη κατέγραψε μείωση 1,3%."); expect(say(0, -1.3)).toBe("Η Ευρωζώνη κατέγραψε μείωση 1,3%."); expect(say(-2, 1.3)).toBe("Η Ευρωζώνη κατέγραψε αύξηση 1,3%."); expect(say(-2, 0)).toMatch(/έμεινε σταθερό\.$/);
    for (const a of [-2, 0, 2]) for (const b of [-1, 0, 1]) expect(say(a, b)).not.toMatch(/[Κκ]αλύτερ|[Χχ]ειρότερ|[−-]\d/);
  });
  it("says what prices do, also at zero and below", () => {
    const say = (el: number, ea: number) => { const x = inflationNextTo(el, ea, (v) => value(v, "percent")); return `${x.head}. ${x.body}`; };
    expect(say(4.4, 3.7)).toBe("Οι τιμές ανεβαίνουν. Πιο γρήγορα από την Ευρωζώνη, όπου ο πληθωρισμός είναι 3,7%."); expect(say(2, 3.7)).toContain("Πιο αργά από την"); expect(say(2, 2)).toContain("Με τον ίδιο ρυθμό με την Ευρωζώνη");
    expect(say(0, 1)).toBe("Οι τιμές παραμένουν σταθερές. Ο πληθωρισμός είναι χαμηλότερος από την Ευρωζώνη, όπου είναι 1,0%.");
    expect(say(-1, -2)).toBe("Οι τιμές πέφτουν. Ο πληθωρισμός είναι υψηλότερος από την Ευρωζώνη, όπου είναι −2,0%."); expect(say(-1, -1)).toContain("Όσο και στην Ευρωζώνη"); expect(say(1, -1)).toMatch(/^Οι τιμές ανεβαίνουν\. Ο πληθωρισμός είναι υψηλότερος/);
  });
  it("writes the three statements", () => { for (const id of LEADS) expect(statement(id)?.body).toMatch(/\d%\.$/); });
  // These run with new data every day, so they check rules and no particular values.
  it("compares two countries at a period both have", () => {
    for (const l of LEADS) { const x = pair(l)!; for (const g of GEOS) expect(series(l, g, x.spec.view).find((p) => p.p === x.p)?.v).toBeCloseTo(g === "EL" ? x.el : x.ea, 1); }
  });
});

describe("full files", () => {
  beforeAll(async () => { await Promise.all(INDICATORS.map((i) => load(i.id))); });
  it.each(INDICATORS.map((i) => [i.id, i] as const))("%s: every view has a series", (id, ind) => {
    for (const v of ind.views) expect(chartSeries({ ind, spec: v, geos: GEOS, years: 0 }).length, `${id} ${v.view}`).toBe(["ecb_deposit_rate", "tourism_nights", "gdp_per_capita_pps", "actual_individual_consumption"].includes(id) ? 1 : 2);
  });
  it("opens tourism on the yearly total and keeps its gap", () => {
    const total = series("tourism_nights", "EL", "rolling_sum_12"), line = info("tourism_nights")!.line!;
    expect(line.view).toBe("rolling_sum_12");
    expect(line.recent.EL.at(-1)).toEqual([total.at(-1)!.p, total.at(-1)!.v]);
    expect(total.find((x) => x.p === "2020-06")).toMatchObject({ v: null });
  });
  it("keeps the documented gap in the 10-year yield", () => {
    const s = series("greek_10y_yield", "EL", "original");
    expect(s.find((x) => x.p === "2015-07")).toMatchObject({ v: null });
  });
  it("cuts to the reader's own dates", () => {
    const ind = bySlug("real-gdp")!;
    const [el] = chartSeries({ ind, spec: ind.views[0], geos: ["EL"], years: 10, window: { from: Date.UTC(2008, 0, 1), to: Date.UTC(2012, 11, 31) } });
    expect([el.pts[0].p, el.pts.at(-1)!.p]).toEqual(["2008-Q1", "2012-Q4"]);
  });
});

describe("explanations", () => {
  it.each(INDICATORS.map((i) => [i.id] as const))("%s: 60 to 100 words", (id) => {
    const words = Object.values(ABOUT[id]).join(" ").split(/\s+/).length;
    expect(words).toBeGreaterThanOrEqual(60); expect(words).toBeLessThanOrEqual(["gdp_per_capita_pps", "median_income", "poverty_risk"].includes(id) ? 120 : 100);
  });
  it("does not call a slower rise a fall", () => {
    const permits = INDICATORS.find((i) => i.id === "building_permits")!, prices = INDICATORS.find((i) => i.id === "hicp_inflation")!, rate = INDICATORS.find((i) => i.id === "unemployment_rate")!;
    expect(pace(permits, 10.8, 19.4)).toBe("Η αύξηση συνεχίζεται, με πιο αργό ρυθμό.");
    expect(pace(prices, 4.4, 5.7)).toBe("Οι τιμές συνεχίζουν να ανεβαίνουν, με πιο αργό ρυθμό.");
    expect(pace(permits, -2, 1)).toBe("Πέρασε από αύξηση σε μείωση.");
    expect(pace(rate, 7.7, 8)).toBe("");
  });
});

describe("rules", () => {
  it("knows the next release of series with one date per adjustment", () => expect(isOverdue("industrial_production", "EL", "2099-01-01")).toBe(true));
  it("does not fill missing periods", () => expect(toPoints([["2020-11", 1], ["2021-02", 2]], false).map((x) => x.v)).toEqual([1, null, null, 2]));
  it("flags a series only after its release is due", () => {
    const due = info("real_gdp")!.next_release_by.EL!;
    expect(isOverdue("real_gdp", "EL", due)).toBe(false);
    expect(isOverdue("real_gdp", "EL", "2099-01-01")).toBe(true);
    expect(isOverdue("ecb_deposit_rate", "EA", "2099-01-01")).toBe(false);
  });
  it("shows a missing indicator as missing", () => expect(headline({ ...INDICATORS[0], id: "nothing" }).last).toBeUndefined());
  it("finds every indicator by its address", () => { for (const i of INDICATORS) expect(bySlug(slug(i.id))).toBe(i); });
  it("formats in Greek", () => {
    expect(num(1234.56, 2)).toBe("1.234,56");
    expect(value(-1.5, "percent")).toBe("−1,5%");
    expect(value(null, "percent")).toBe("–");
    expect(signed(0.04)).toBe("0,0");
    expect(period("2026-Q3", true)).toBe("Ιούλιος έως Σεπτέμβριος 2026");
    expect(when("2026-01", { view: "yoy_pct_avg3" }, true)).toBe("Νοέμβριος 2025 έως Ιανουάριος 2026");
    expect(when("2026-09", { view: "yoy_pct_avg3" }, true)).toBe("Ιούλιος έως Σεπτέμβριος 2026");
    expect(when("2026-Q2", { view: "original", year: true }, true)).toBe("12 μήνες έως Ιούνιο 2026");
    expect(period("2026-12-23", true)).toBe("23 Δεκεμβρίου 2026");
  });
  it("writes compact dates that do not break across lines", () => {
    const plain = (s: string) => { expect(s).not.toMatch(/ /); return s.replaceAll("\u00a0", " ").replaceAll("\u2060", ""); };
    expect(["2026-Q1", "2026-Q2", "2026-Q3", "2026-Q4"].map((p) => plain(period(p)))).toEqual(["Ιαν. – Μάρ. 2026", "Απρ. – Ιούν. 2026", "Ιούλ. – Σεπ. 2026", "Οκτ. – Δεκ. 2026"]);
    expect(["2026-01", "2026-03", "2026-07", "2026-09", "2026-12"].map((p) => plain(period(p)))).toEqual(["Ιαν. 2026", "Μάρ. 2026", "Ιούλ. 2026", "Σεπ. 2026", "Δεκ. 2026"]);
    expect(plain(period("2026-12-23"))).toBe("23 Δεκ. 2026");
    expect(plain(when("2026-01", { view: "yoy_pct_avg3" }))).toBe("Νοέ. 2025 – Ιαν. 2026");
    for (const [p, s] of [["2026-Q2", { view: "original", year: true }], ["2026-06", { view: "rolling_sum_12" }]] as const) expect(when(p, s).replaceAll("\u00a0", " ")).toBe("12 μήνες έως Ιούν. 2026");
  });
});

describe("other countries", () => {
  it("uses the registry's names", () => {
    const { countries } = JSON.parse(readFileSync("../registry/countries.json", "utf8")) as { countries: { code: string; name_el: string }[] };
    for (const c of countries) if (c.code in COUNTRY_NAME && c.code !== "EU27") expect(geoName(c.code)).toBe(c.name_el);
  });
  it.each(INDICATORS.filter((i) => i.id !== "ecb_deposit_rate").map((i) => [i.id, i] as const))("%s: the lines agree with the comparison the pipeline wrote", async (id, ind) => {
    await loadCountries(id);
    const { comparison: c } = JSON.parse(readFileSync(`../data/processed/countries/${id}.json`, "utf8")) as { comparison: { view: Transformation; period: string; values: Record<string, number> } };
    expect(c.view).toBe(ind.views[0].view);
    const codes = Object.keys(c.values).filter((g) => g !== "EL" && g !== "EA");
    expect(codes.length).toBeGreaterThan(9);
    for (const g of codes) { expect(info(id)!.countries).toContain(g); expect(series(id, g, c.view).find((p) => p.p === c.period)?.v).toBeCloseTo(c.values[g], 1); }
  });
  it("keeps a country's colour when another one leaves", () => {
    setCountries(["DE", "IT", "XX", "PT", "CY", "ES"]);
    expect(chosen()).toEqual(["DE", "IT", "PT", "CY"]);
    removeCountry("DE");
    expect([colourKey("IT"), colourKey("PT")]).toEqual(["C2", "C3"]);
    addCountry("ES");
    expect(colourKey("ES")).toBe("C1");
    setCountries([]);
  });
});

describe("colours of a comparison", () => {
  const rule = (id: string) => INDICATORS.find((i) => i.id === id)!.comparison;
  it("follows the owner's rules, from Greece's side", () => {
    expect(judge(rule("real_gdp"), 2, 1)).toBe("favorable"); expect(judge(rule("real_gdp"), 1, 2)).toBe("unfavorable");
    expect(judge(rule("unemployment_rate"), 2, 1)).toBe("unfavorable"); expect(judge(rule("unemployment_rate"), 1, 2)).toBe("favorable");
    expect(judge(rule("employment"), 0.7, 0.4)).toBe("favorable"); for (const id of ["youth_unemployment_rate", "poverty_risk"]) expect(judge(rule(id), 20, 10)).toBe("unfavorable");
    for (const id of ["real_income", "household_saving_rate"]) { expect(judge(rule(id), 2, 1)).toBe("favorable"); expect(judge(rule(id), -2, 1)).toBe("unfavorable"); }
    for (const id of ["hicp_inflation", "current_account"]) { expect(judge(rule(id), 9, 1)).toBe("neutral"); expect(judge(rule(id), 1, 9)).toBe("neutral"); }
  });
  it("is neutral for equal values and without a rule", () => {
    expect(judge("higher_is_favorable", 3.4, 3.4)).toBe("neutral"); expect(judge(undefined, 9, 1)).toBe("neutral");
    expect(INDICATORS.filter((i) => i.comparison).map((i) => i.id).sort()).toEqual(["employment", "household_saving_rate", "poverty_risk", "real_gdp", "real_income", "unemployment_rate", "youth_unemployment_rate"]);
  });
  it("keeps half a point either side of pay neutral", () => {
    for (const wage of [31.9, 0, -4.3]) {
      expect(judgePrices(wage + 0.5, wage)).toBe("neutral"); expect(judgePrices(wage - 0.5, wage)).toBe("neutral"); expect(marks(wage + 0.5, wage)).toEqual([]);
      expect(judgePrices(wage + 0.6, wage)).toBe("unfavorable"); expect(judgePrices(wage - 0.6, wage)).toBe("favorable");
    }
  });
  it("colours only the stretch between the price and pay, whatever the signs", () => {
    expect(marks(60, 32)).toEqual([{ kind: "bar", from: 32, to: 60 }]);
    expect(marks(26, 32)).toEqual([{ kind: "gap", from: 26, to: 32 }]);
    expect(marks(0, 5)).toEqual([{ kind: "gap", from: 0, to: 5 }]);
    expect(marks(-2, 16)).toEqual([{ kind: "gap", from: 0, to: 16 }]);
    expect(marks(6, -3)).toEqual([{ kind: "gap", from: -3, to: 0 }, { kind: "bar", from: 0, to: 6 }]);
    expect(marks(-2, -5)).toEqual([{ kind: "gap", from: -5, to: -2 }]);
    expect(marks(-5, -2)).toEqual([{ kind: "bar", from: -5, to: -2 }]);
  });
  it("never colours a part of the bar that was not measured", () => {
    for (const base of bases("hourly")) for (const c of COSTS) { const p = changeSince(c.id, base), w = changeSince("wages", base)!; if (p != null) for (const m of marks(p, w)) if (m.kind === "bar") { expect(m.from).toBeGreaterThanOrEqual(Math.min(0, p)); expect(m.to).toBeLessThanOrEqual(Math.max(0, p)); } else expect(m.to <= Math.min(0, p) || m.from >= Math.max(0, p)).toBe(true); }
  });
});

describe("GDP per capita in PPS", () => {
  const ind = byId("gdp_per_capita_pps"), f = info("gdp_per_capita_pps")!;
  it("follows real GDP, in the same topic", () => { const a = INDICATORS.filter((i) => i.group === "activity").map((i) => i.id); expect(a.indexOf(ind.id)).toBe(a.indexOf("real_gdp") + 1); });
  it("measures everything against the EU, which is always 100", () => { expect(ind.refLine!.at).toBe(100); expect(f.comparison!.values.EU27).toBe(100); });
  it("gives the change in index points", () => { expect(ind.change).toBe("index"); expect(f.headline_values.EL!.change).toBe(f.headline_values.EL!.value - f.headline_values.EL!.previous!); expect(longUnit(ind, 2)).toBe("μονάδες δείκτη"); });
  it("shows ten values for ten years, and no invented ones", async () => {
    await load(ind.id); const pts = series(ind.id, "EL", "original");
    expect(pts[0].p).toBe("1995"); expect(pts.every((p) => /^\d{4}$/.test(p.p) && p.v != null)).toBe(true); expect(clip(pts, 10).length).toBeGreaterThanOrEqual(9); expect(clip(pts, 10).length).toBeLessThanOrEqual(10);
  });
});

describe("standard of living", () => {
  const NEW = ["median_income", "actual_individual_consumption", "income_inequality", "poverty_risk"], raw = (id: string) => JSON.parse(readFileSync(`../data/processed/${id}.json`, "utf8")) as { series: Record<string, [string, number, string][]>; retrieval: { dataset: string; params: Record<string, string> } };
  it("makes 27 indicators, each in the topic the owner chose", () => { expect(INDICATORS.length).toBe(27); expect(NEW.map((id) => byId(id).group)).toEqual(["households", "activity", "households", "households"]); });
  it("puts consumption right after GDP per capita, and each names the other", () => {
    const a = INDICATORS.map((i) => i.id); expect(a.indexOf("actual_individual_consumption")).toBe(a.indexOf("gdp_per_capita_pps") + 1);
    expect(byId("gdp_per_capita_pps").related).toContain("actual_individual_consumption"); expect(byId("actual_individual_consumption").related).toContain("gdp_per_capita_pps");
  });
  it("names related indicators that exist, never itself", () => { for (const i of INDICATORS) for (const r of i.related ?? []) { expect(byId(r), `${i.id} ${r}`).toBeDefined(); expect(r).not.toBe(i.id); } });
  it.each(NEW)("%s: shows every stored year and no other", async (id) => {
    await load(id); for (const [g, obs] of Object.entries(raw(id).series)) expect(series(id, g, "original").filter((p) => p.v != null).map((p) => [p.p, p.v])).toEqual(obs.map(([p, v]) => [p, v]));
  });
  it("gives units, not percentages, for the Gini and money for income", () => {
    expect(value(31.6, byId("income_inequality").views[0].unit)).toBe("31,6"); expect(longUnit(byId("income_inequality"), 2)).toBe("μονάδες δείκτη");
    expect(value(11700, byId("median_income").views[0].unit, 0)).toBe("11.700\u00a0€"); expect(longUnit(byId("median_income"), 850)).toBe("ευρώ"); expect(longUnit(byId("poverty_risk"), 2)).toBe("ποσοστιαίες μονάδες");
  });
  it("does not call a lower Gini good", () => expect(byId("income_inequality").polarity).toBe("neutral"));
  it("says that the year is the survey's", () => { expect(when("2025", { view: "original", survey: true }, true)).toBe("έρευνα του 2025"); for (const id of ["median_income", "income_inequality", "poverty_risk"]) { expect(byId(id).views[0].survey).toBe(true); expect(byId(id).caveat).toContain("προηγούμενο ημερολογιακό έτος"); } });
  it("both lines of the comparison with Europe share dataset, base and years", () => {
    const [a, b] = ["gdp_per_capita_pps", "actual_individual_consumption"].map(raw);
    expect(a.retrieval.dataset).toBe(b.retrieval.dataset); expect(a.retrieval.params.indic_ppp).toBe(b.retrieval.params.indic_ppp); expect(a.series.EL.map((o) => o[0])).toEqual(b.series.EL.map((o) => o[0]));
  });
  it("keeps the marks of the source", () => {
    for (const id of ["gdp_per_capita_pps", ...NEW]) for (const [g, obs] of Object.entries(raw(id).series)) obs.forEach(([p, , f], i) => { if (f && !(i === 0 && f === "b")) expect(info(id)!.marks![g][p]).toBe(f); });
    expect(markText({ EL: { "2024": "p", "2025": "p" }, EA: { "2025": "p", "2020": "b" } })).toBe("Προσωρινά στοιχεία: 2024, 2025. Διακοπή συγκρισιμότητας: 2020."); expect(markText({ EL: { "2024": "p" } }, () => false)).toBe(""); expect(markText(undefined)).toBe("");
  });
  it.each(HARDSHIPS.map((h) => h.id))("%s: the history is the stored series and ends at the figure in the row", (id) => {
    for (const g of ["EL", "EA"] as const) { const v = hardship!.indicators[id].values[g], h = history(id, g); expect(Object.fromEntries(h.filter((p) => p.v != null).map((p) => [p.p, p.v]))).toEqual(v); expect(h.find((p) => p.p === hardship!.year)!.v).toBe(v[hardship!.year]); }
  });
});

describe("methodology", () => {
  it("lists changes newest first, each complete", () => {
    expect(CHANGES.length).toBeGreaterThan(0);
    CHANGES.forEach((c, i) => { expect(c.date).toMatch(/^20\d\d-\d\d-\d\d$/); if (i) expect(c.date <= CHANGES[i - 1].date).toBe(true); for (const t of [c.title, c.what, c.why]) expect(t.length).toBeGreaterThan(5); for (const id of c.indicators) expect(byId(id), id).toBeDefined(); });
  });
  // The published formulas, worked out here with the stored files, against what the pipeline and the page give.
  it("publishes the formulas that the code uses", async () => {
    expect(FORMULAS.length).toBe(12);
    const f = (id: string) => JSON.parse(readFileSync(`../data/processed/${id}.json`, "utf8")) as { series: Record<string, [string, number][]>; derived: Record<string, Record<string, [string, number][]>> };
    const m = (s: [string, number][]) => new Map(s.map(([p, v]) => [p, v])), near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(1e-4 * Math.max(1, Math.abs(b)) + 1e-4), back = (p: string, n: number) => { const [y, k] = p.split("-").map(Number), t = y * 12 + k - 1 - n; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`; };
    const gdp = f("real_gdp"), g = m(gdp.series.EL); for (const [p, v] of gdp.derived.yoy_pct.EL) near(v, (g.get(p)! / g.get(`${+p.slice(0, 4) - 1}${p.slice(4)}`)! - 1) * 100);
    for (const [p, v] of gdp.derived.qoq_pct.EL) { const q = +p.slice(6); near(v, (g.get(p)! / g.get(q > 1 ? `${p.slice(0, 6)}${q - 1}` : `${+p.slice(0, 4) - 1}-Q4`)! - 1) * 100); }
    const base = [1, 2, 3, 4].reduce((a, q) => a + g.get(`2021-Q${q}`)!, 0) / 4; for (const [p, v] of gdp.derived.index_100.EL) near(v, (g.get(p)! / base) * 100);
    const n = f("tourism_nights"), t = m(n.series.EL), total = m(n.derived.rolling_sum_12.EL); for (const [p, v] of total) near(v, Array.from({ length: 12 }, (_, i) => t.get(back(p, i))!).reduce((a, x) => a + x, 0));
    const avg = (p: string) => [0, 1, 2].reduce((a, i) => a + t.get(back(p, i))!, 0) / 3; for (const [p, v] of n.derived.yoy_pct_avg3.EL) near(v, (avg(p) / avg(back(p, 12)) - 1) * 100);
    const r = historicRange(series("unemployment_rate", "EL", "original"))!, last = lastPoint(series("unemployment_rate", "EL", "original"))!.v!; near(r.pos, ((last - r.min) / (r.max - r.min)) * 100);
  });
  it("writes a mail that names the page and nothing else about the reader", () => {
    const u = new URL(reportMail("wages")), body = u.searchParams.get("body")!;
    expect(u.pathname).toBe("sterg@moneyminority.com"); expect(u.searchParams.get("subject")).toBe("Data Lab – Αναφορά σφάλματος");
    expect(body.split("\r\n")).toEqual(["Σελίδα:", "https://moneyminority.com/greek-economy/wages/", "", "Περιγραφή σφάλματος:", "", "", "Σχετική πηγή (προαιρετικά):", ""]);
    expect(reportMail("")).toContain(encodeURIComponent("https://moneyminority.com/greek-economy/\r\n")); expect(reportMail("x?secret=1")).not.toContain("secret"); expect(reportMail("wages")).not.toMatch(/[ \n+]/);
  });
});

describe("households", () => {
  const ALL = ["wages" as const, ...COSTS.map((c) => c.id)];
  it.each(ALL)("%s: the default base year gives the change the pipeline wrote", (id) => {
    expect(line(id, costs!.base).at(-1)!.p).toBe(costs!.period);
    expect(Math.abs(changeSince(id, costs!.base)! - costs!.change[id])).toBeLessThanOrEqual(0.05 + 1e-4);
    expect(costs!.sources[id].url).toMatch(/^https:/);
  });
  const PAYS: Pay[] = ["annual", "hourly"];
  it("opens with yearly pay since 2021", () => { expect([DEFAULT_PAY, defaultBase("annual"), defaultBase("hourly")]).toEqual(["annual", "2021", "2021"]); });
  it.each(PAYS)("%s: offers whole years only, and the owner's years among them", (pay) => {
    expect(bases(pay)).toEqual(expect.arrayContaining(["2009", "2015", "2019", "2021", "2023"]));
    expect(bases(pay)).not.toContain(lastPeriod(pay).slice(0, 4));
    expect(bases(pay)).not.toContain("2005");
  });
  it.each(PAYS)("%s: every line has the base year at 100 and ends at the change next to the bar", (pay) => {
    const end = lastPeriod(pay), step = pay === "annual" ? 1 : 4;
    for (const base of bases(pay)) for (const id of [PAY[pay].series, ...COSTS.map((c) => c.id)]) {
      const pts = line(id, base, end), year = pts.filter((p) => p.p.startsWith(base)).map((p) => p.v!);
      expect(year.length).toBe(step);
      expect(pts.every((p, i) => Number.isFinite(p.t) && (!i || p.t > pts[i - 1].t))).toBe(true);
      expect(year.reduce((a, v) => a + v, 0) / step).toBeCloseTo(100, 8);
      expect(pts.at(-1)!.p).toBe(end);
      expect(pts.at(-1)!.v! - 100).toBeCloseTo(changeSince(id, base, end)!, 8);
    }
  });
  it("agrees with a calculation by hand from the stored file", () => {
    const f = JSON.parse(readFileSync("../data/households/costs.json", "utf8")) as { periods: string[]; period: string; values: Record<string, number[]> };
    for (const base of ["2009", "2015", "2019"]) for (const [id, v] of Object.entries(f.values)) {
      const i = f.periods.indexOf(`${base}-Q1`), mean = (v[i] + v[i + 1] + v[i + 2] + v[i + 3]) / 4;
      expect(changeSince(id as "wages", base)).toBeCloseTo((v[f.periods.indexOf(f.period)] / mean - 1) * 100, 8);
    }
  });
  it("gives no number for a year without data", () => {
    for (const y of ["1999", "2099"]) { expect(line("food", y)).toEqual([]); expect(changeSince("food", y)).toBeNull(); expect(changeSince("salary", y, lastPeriod("annual"))).toBeNull(); }
    expect(changeSince("prices", lastPeriod("annual"), lastPeriod("annual"))).toBeNull();
  });
  it("compares yearly pay with prices over the same years, as the pipeline does", () => {
    const f = costs!.full_time_pay!, end = lastPeriod("annual");
    expect(end).toBe(String(f.year));
    expect(Math.abs(changeSince("salary", costs!.base, end)! - f.change)).toBeLessThanOrEqual(0.0501);
    expect(Math.abs(changeSince("prices", costs!.base, end)! - f.prices_change)).toBeLessThanOrEqual(0.0501);
  });
  it("divides pay by prices for what pay can buy", () => {
    expect(realChange(10, 10)).toBeCloseTo(0, 10);
    expect(realChange(50, 25)).toBeCloseTo(20, 10); // not 25, the difference
    expect(realChange(-11.4, 29.5)).toBeCloseTo(-31.58, 2);
    // The same from the levels, for both kinds of pay and every year.
    const f = JSON.parse(readFileSync("../data/households/costs.json", "utf8")) as { periods: string[]; period: string; values: Record<string, number[]>; annual: Record<string, Record<string, number>>; full_time_pay: { values: Record<string, number> } };
    const mean = (id: string, y: string) => { const i = f.periods.indexOf(`${y}-Q1`); return f.values[id].slice(i, i + 4).reduce((a, v) => a + v, 0) / 4; }, now = (id: string) => f.values[id][f.periods.indexOf(f.period)];
    const real = (pay: Pay, b: string) => realChange(changeSince(PAY[pay].series, b, lastPeriod(pay))!, changeSince("prices", b, lastPeriod(pay))!), end = lastPeriod("annual"), w = f.full_time_pay.values;
    for (const b of bases("annual")) expect(real("annual", b)).toBeCloseTo((w[end] / w[b] / (f.annual.prices[end] / f.annual.prices[b]) - 1) * 100, 8);
    for (const b of bases("hourly")) expect(real("hourly", b)).toBeCloseTo((now("wages") / mean("wages", b) / (now("prices") / mean("prices", b)) - 1) * 100, 8);
    // The official yearly averages and our own means of the quarters tell the same story.
    for (const id of COSTS.map((c) => c.id)) for (const b of bases("annual")) expect(Math.abs(f.annual[id][end] / f.annual[id][b] / (mean(id, end) / mean(id, b)) - 1)).toBeLessThan(0.002);
    expect(yearly("prices", String(+end + 1))).toBeNull();
  });
  it("writes the opening in correct Greek whichever way things move", () => {
    const say = (w: number, p: number, pay: Pay = "annual") => opening(pay, "2009", pay === "annual" ? "2025" : "2026-Q3", w, p).join("");
    expect(say(-11.415, 29.476)).toBe("Από το 2009 έως το 2025, ο μέσος μικτός ετήσιος μισθός στην Ελλάδα μειώθηκε κατά 11,4%, ενώ οι τιμές αυξήθηκαν κατά 29,5%. Συνυπολογίζοντας τον πληθωρισμό, η αγοραστική δύναμη του μέσου μισθού μειώθηκε κατά 31,6%.");
    expect(say(10, 4, "hourly").replace(/[\u00a0\u2060]/g, (c) => (c === "\u2060" ? "" : " "))).toBe("Από το 2009 έως το διάστημα Ιούλ. – Σεπ. 2026, το μέσο μικτό ωρομίσθιο στην Ελλάδα αυξήθηκε κατά 10,0%, ενώ οι τιμές αυξήθηκαν κατά 4,0%. Συνυπολογίζοντας τον πληθωρισμό, η αγοραστική δύναμη του μέσου ωρομισθίου αυξήθηκε κατά 5,8%.");
    // Three verbs, each on its own.
    expect(say(3, 5)).toMatch(/μισθός στην Ελλάδα αυξήθηκε κατά 3,0%, ενώ οι τιμές αυξήθηκαν κατά 5,0%.*μισθού μειώθηκε κατά 1,9%\.$/);
    expect(say(-3, -5)).toMatch(/μειώθηκε κατά 3,0%, ενώ οι τιμές μειώθηκαν κατά 5,0%.*μισθού αυξήθηκε κατά 2,1%\.$/);
    expect(say(0.04, 2)).toMatch(/μισθός στην Ελλάδα παρέμεινε αμετάβλητος, ενώ οι τιμές αυξήθηκαν κατά 2,0%.*μειώθηκε κατά 1,9%\.$/);
    expect(say(0, 2, "hourly")).toContain("ωρομίσθιο στην Ελλάδα παρέμεινε αμετάβλητο, ");
    expect(say(3, 0)).toContain("ενώ οι τιμές παρέμειναν αμετάβλητες. ");
    expect(say(3, 3)).toMatch(/η αγοραστική δύναμη του μέσου μισθού παρέμεινε αμετάβλητη\.$/);
    for (const pay of PAYS) for (const b of bases(pay)) { const e = lastPeriod(pay), t = opening(pay, b, e, changeSince(PAY[pay].series, b, e)!, changeSince("prices", b, e)!); expect(t.length).toBe(7); expect(t.join("")).not.toMatch(/κατά [−-]|κατά 0,0%|NaN/); }
  });
  it.each(HARDSHIPS.map((h) => h.id))("%s: Greece and the euro area have a share for the year shown", (id) => {
    for (const g of ["EL", "EA"]) { const v = hardship!.indicators[id].values[g][hardship!.year]; expect(v).toBeGreaterThan(0); expect(v).toBeLessThan(100); }
  });
});

describe("overview", () => {
  it("shows the owner's figures in the owner's order, each once", () => {
    const ids = [HOUSEHOLDS, DEBT, LEADING].map((l) => l.map((f) => f.id));
    expect(ids).toEqual([["real_income", "household_saving_rate", "house_prices", "food_inflation"], ["government_debt", "current_account", "bond_spread"], ["economic_sentiment", "consumer_confidence", "building_permits"]]);
    for (const id of ids.flat()) expect(headline(byId(id)).last, id).toBeDefined();
    const all = [...LEADS, ...ids.flat(), ...VERSUS.map((v) => v.id)]; expect(new Set(all).size).toBe(all.length);
  });
  it("gives every change its own unit", () => { expect(longUnit(byId("economic_sentiment"), 2)).toBe("μονάδες δείκτη"); expect(longUnit(byId("consumer_confidence"), 2)).toBe("μονάδες ισοζυγίου"); expect(longUnit(byId("building_permits"), 2)).toBe("ποσοστιαίες μονάδες"); });
  it("compares the five rows in the owner's order", () => { expect(VERSUS.map((v) => v.id)).toEqual(["youth_unemployment_rate", "employment", "poverty_risk", "unexpected_expense", "housing_overburden"]); });
  it.each(VERSUS.filter((v) => !hardship!.indicators[v.id]).map((v) => v.id))("%s: both values belong to the period next to them, for every country", async (id) => {
    await Promise.all([load(id), loadCountries(id)]);
    const view = byId(id).views[0].view, at = (g: Geo, p: string) => series(id, g, view).find((x) => x.p === p)?.v;
    expect(pair(id)).not.toBeNull();
    for (const g of ["EA", ...comparable()]) {
      const x = pair(id, g);
      if (!x) continue;
      expect(Math.abs(at("EL", x.p)! - x.el), g).toBeLessThanOrEqual(0.0501);
      expect(Math.abs(at(g, x.p)! - x.ea), g).toBeLessThanOrEqual(0.0501);
      const both = series(id, "EL", view).filter((p) => p.v != null && at(g, p.p) != null).at(-1)!;
      expect(x.p, g).toBe(both.p);
    }
  });
  it.each(["unexpected_expense", "housing_overburden"])("%s: both shares are stored ones of the same survey", (id) => {
    const f = (JSON.parse(readFileSync("../data/households/hardship.json", "utf8")) as HardshipFile).indicators[id], v = VERSUS.find((x) => x.id === id)!;
    for (const [g, c] of Object.entries(hardship!.indicators[id].comparison)) {
      const own = f.values[g] ?? f.countries![g], row = versusRow(v, g)!;
      expect([c.el, c.other]).toEqual([f.values.EL[c.period], own[c.period]]); expect([row.el, row.other]).toEqual([c.el, c.other]); expect(row.note).toContain(c.period);
      expect(Object.keys(own).filter((y) => y > c.period && own[y] != null && f.values.EL[y] != null)).toEqual([]);
    }
    expect(versusRow(v, "EA")!.other).toBe(f.values.EA[hardship!.year]);
  });
  it("takes the newest year in common, and says when there is none", () => {
    const f = { year: "2025", indicators: { x: { values: { EL: { "2023": 1, "2024": 2, "2025": 3 }, EA: { "2025": 9 } }, countries: { DE: { "2024": 7 }, IT: { "2023": 7 }, FR: { "2025": null } }, source: { label_el: "", url: "" } } } } as HardshipFile;
    expect(sharesOf(f)!.indicators.x.comparison).toEqual({ EA: { period: "2025", el: 3, other: 9 }, DE: { period: "2024", el: 2, other: 7 } });
    const none = versusRow(VERSUS[3], "XX")!; expect(none.other).toBeNull(); expect(none.tone).toBeUndefined(); expect(none.el).toBeGreaterThan(0);
  });
  it("draws what is left of pay from zero in the base year to the figure above it", () => {
    for (const base of [PAY_BASE, defaultBase("annual")]) {
      const pts = realLine("annual", base), end = lastPeriod("annual"), w = costs!.full_time_pay!.values, p = costs!.annual!.prices;
      expect(pts.find((x) => x.p === base)!.v).toBeCloseTo(0, 10);
      for (const x of pts) if (x.v != null) expect(x.v).toBeCloseTo((w[x.p] / w[base] / (p[x.p] / p[base]) - 1) * 100, 8);
      expect(pts.at(-1)!.p).toBe(end); expect(pts.at(-1)!.v).toBeCloseTo(realChange(changeSince("salary", base, end)!, changeSince("prices", base, end)!), 8);
    }
    expect(realChange(10, 5)).toBeGreaterThan(0); expect(realChange(5, 10)).toBeLessThan(0);
  });
  it("shows the two series of the households page next to the EU", () => {
    const c = convergence()!;
    for (const r of c.rows) { expect(r.value).toBe(series(r.id, "EL", "original").find((p) => p.p === c.year)!.v); expect(headline(byId(r.id)).last!.p >= c.year).toBe(true); }
    expect([71, 100, 104].map(fromAverage)).toEqual(["29% κάτω από τον μέσο όρο της ΕΕ", "Ίσο με τον μέσο όρο της ΕΕ", "4% πάνω από τον μέσο όρο της ΕΕ"]);
    expect(barEnd([71, 83])).toBe(110); for (const v of [104, 110, 137.2, 260]) { expect(barEnd([71, v])).toBeGreaterThan(v); }
  });
  it("has presets that leave the topics alone", () => { for (const p of PRESETS) { expect(INDICATORS.filter((i) => inCategory(i, p.id)).map((i) => i.id).sort()).toEqual([...p.ids].sort()); expect(GROUPS.map((g) => g.id)).not.toContain(p.id); } expect(PRESETS[0].ids).toEqual(expect.arrayContaining(DEBT.map((d) => d.id))); });
  it("keeps every indicator in one topic of the filter", () => { for (const i of INDICATORS) expect(GROUPS.filter((g) => g.id === i.group).length).toBe(1); });
});

describe("recession risk", () => {
  it("puts every indicator in one group", () => {
    expect(RISK_GROUPS.map((g) => g.name)).toEqual(["Πρόδρομες ενδείξεις", "Πραγματική οικονομία", "Τράπεζες και αγορές"]);
    expect(RISK_GROUPS.flatMap((g) => rows.filter((r) => r.group === g.id)).length).toBe(rows.length);
  });
  it("has every indicator once", () => { expect(rows.length).toBe(14); expect(new Set(rows.map((r) => r.id)).size).toBe(14); });
  it("dates are in order and do not overlap", () => RECESSIONS.forEach((r, i) => { expect(r.to).toBeGreaterThan(r.from); if (i) expect(r.from).toBeGreaterThan(RECESSIONS[i - 1].to); }));
  it.each(rows.map((r) => [r.id, r] as const))("%s: the line ends at the figure next to it", (_, r) => {
    const end = lastPoint(r.pts)!;
    expect(end.p).toBe(r.last.p);
    expect(Math.abs(end.v! - r.last.v)).toBeLessThanOrEqual(0.5 * 10 ** -r.ind.views[0].decimals + 1e-9);
  });
  it.each(rows.map((r) => [r.id, r] as const))("%s: the worst value is not better than the first", (_, r) => {
    const names = shown.map((x) => x.name);
    for (const e of episodes(r)) { expect(names).toContain(e.name); expect(r.worst === "min" ? e.worst.v! <= e.start.v! : e.worst.v! >= e.start.v!).toBe(true); }
  });
});

describe("addresses", () => {
  const base = import.meta.env.BASE_URL;
  it("reads back every address it writes, with and without countries", () => {
    for (const v of ["", ...VIEWS]) for (const c of (v === "" ? [{}] : [{}, { countries: "EL,ES,PT", range: "20y" }]) as Params[]) {
      const u = new URL(href(v, c), "https://example.org");
      expect(readAddress(u.pathname, u.hash)).toEqual({ view: v, params: c, old: false });
    }
    expect(href("unemployment-rate", { countries: "EL,ES,PT", range: "20y" })).toBe(`${base}unemployment-rate/#countries=EL,ES,PT&range=20y`);
  });
  it("links to a place inside a view", () => {
    expect(href("households", "living-standards")).toBe(`${base}households/#living-standards`);
    expect(readAddress(`${base}households/`, "#living-standards")).toEqual({ view: "households", params: {}, old: false, anchor: "living-standards" });
    expect(readAddress(`${base}households/`, "#base=2009")).toEqual({ view: "households", params: { base: "2009" }, old: false });
    expect(readAddress(base, "#indicators")).toEqual({ view: "charts", params: { view: "table" }, old: true });
  });
  it("still opens every older form of link", () => {
    const both = { countries: "EL,EA,DE,IT" };
    expect(readAddress(base, "#real-gdp/DE-IT")).toEqual({ view: "real-gdp", params: both, old: true });
    expect(readAddress(`${base}real-gdp/`, "#DE-IT")).toEqual({ view: "real-gdp", params: both, old: false });
    for (const v of ["charts", "households", "building-permits"]) expect(readAddress(base, `#${v}`)).toEqual({ view: v, params: {}, old: true });
    // A hidden view opens the overview.
    for (const [p, h] of [[`${base}recession/`, ""], [base, "#recession"]]) expect(readAddress(p, h).view).toBe(SHOW_RECESSION ? "recession" : "");
    expect(VIEWS.includes("recession")).toBe(SHOW_RECESSION);
    expect(readAddress(base, "#economy")).toMatchObject({ view: "charts", old: true });
    expect(readAddress(base, "#unemployment-rate?countries=EL,ES&range=20y")).toEqual({ view: "unemployment-rate", params: { countries: "EL,ES", range: "20y" }, old: true });
  });
  it("reads back every chart configuration it writes", () => {
    for (const ind of INDICATORS) for (const v of ind.views) for (const x of [{ years: 20, own: null, table: false }, { years: 0, own: null, table: true }, { years: 10, own: [2008, 2012] as [number, number], table: false }]) {
      const state: ChartState = { geos: ["EL", "ES", "PT"], view: v.view, ...x };
      const back = readChart(ind, parseParams(writeParams(writeChart(ind, state, chartView(ind).view))));
      expect({ view: chartView(ind).view, table: false, own: null, years: x.years, ...back }).toEqual(state);
    }
  });
  it("drops what makes no sense in a link and keeps the rest", () => {
    const ind = byId("unemployment_rate"), read = (t: string) => readChart(ind, parseParams(t));
    expect(read("countries=EL,XX,es,ES,constructor&range=20y")).toEqual({ geos: ["EL", "ES"], years: 20 });
    expect(read("countries=<script>&range=7y&view=index&from=2012&to=2008&show=x")).toEqual({});
    expect(read("from=1800&to=2010")).toEqual({});
    expect(read("range=&&=&%E0%A4%A&countries=%E0%A4%A")).toEqual({});
    expect(read("countries=DE,IT,ES,PT,FR,EL").geos).toEqual(["DE", "IT", "ES", "PT", "EL"]);
  });
  it("accepts the address without the last slash and with the file name", () => {
    for (const p of ["wages", "wages/", "wages/index.html"]) expect(readAddress(base + p, "").view).toBe("wages");
    expect(readAddress(`${base}index.html`, "").view).toBe("");
  });
  it("gives every address its own title and description, without values that would grow old", () => {
    const pages = ["", ...VIEWS].map(pageOf);
    for (const k of ["title", "description"] as const) expect(new Set(pages.map((p) => p[k])).size).toBe(pages.length);
    for (const p of pages) expect(p.description).not.toMatch(/\d,\d|—|–/);
  });
});
describe("pictures for shared links", () => {
  it("shows the figure of the page with its period, for every indicator", () => {
    for (const ind of INDICATORS) {
      const { last, spec } = headline(ind), card = shareCard(ind)!, text = card.html.replace(/<svg.*<\/svg>/s, "").replace(/<[^>]+>/g, "");
      const bare = (s: string) => s.replace(/[\s\u00a0\u2060]/g, "");
      expect(card.view).toBe(slug(ind.id));
      for (const part of [figure(last!.v, spec), when(last!.p, spec), pageOf(card.view).heading]) { expect(bare(text), ind.id).toContain(bare(part)); expect(bare(card.alt), ind.id).toContain(bare(part)); }
      expect(card.html, ind.id).toContain("<path"); expect(card.html, ind.id).not.toMatch(/NaN|undefined|Infinity/);
    }
  });
});
