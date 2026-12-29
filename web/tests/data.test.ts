/** The site must show exactly what the pipeline calculated. Runs on the real files in ../data. */
import { beforeAll, describe, expect, it } from "vitest";
import { chartSeries } from "../src/lib/chart-data";
import { info, isOverdue, lastPoint, load, loadCountries, series, toPoints, type Geo } from "../src/lib/data";
import { readFileSync } from "node:fs";
import { addCountry, chosen, colourKey, COUNTRY_NAME, geoName, removeCountry, setCountries } from "../src/lib/countries";
import { num, period, signed, value, when } from "../src/lib/format";
import { bySlug, INDICATORS, slug } from "../src/lib/indicators";
import type { Transformation } from "../src/lib/types";
import { headline } from "../src/components/Figures";
import { LEADS, statement } from "../src/components/Overview";
import { comparable, pair } from "../src/components/Versus";
import { isWorse, lags } from "../src/lib/standing";
import { pace } from "../src/components/Figures";
import { verdict } from "../src/components/Households";
import { COSTS, costs, HARDSHIPS, hardship, line } from "../src/lib/households";
import { ABOUT } from "../src/lib/about";
import { href, readAddress, VIEWS } from "../src/lib/navigation";
import { pageOf } from "../src/lib/pages";
import { episodes, RECESSIONS, ROWS as rows, shown } from "../src/lib/recession";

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
  it("writes the three statements", () => { for (const id of LEADS) expect(statement(id)?.body).toMatch(/\d%\.$/); });
  // These run with new data every day, so they check rules and no particular values.
  it("compares two countries at a period both have", () => {
    for (const l of LEADS) { const x = pair(l)!; for (const g of GEOS) expect(series(l, g, x.spec.view).find((p) => p.p === x.p)?.v).toBeCloseTo(g === "EL" ? x.el : x.ea, 1); }
    for (const g of comparable()) { const c = info("hicp_inflation")!.comparison!; if (c.values[g] != null) expect(pair("hicp_inflation", g)).toMatchObject({ p: c.period, ea: Number(c.values[g].toFixed(1)) }); }
  });
});

describe("full files", () => {
  beforeAll(async () => { await Promise.all(INDICATORS.map((i) => load(i.id))); });
  it.each(INDICATORS.map((i) => [i.id, i] as const))("%s: every view has a series", (id, ind) => {
    for (const v of ind.views) expect(chartSeries({ ind, spec: v, geos: GEOS, years: 0 }).length, `${id} ${v.view}`).toBe(["ecb_deposit_rate", "tourism_nights"].includes(id) ? 1 : 2);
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
    expect(words).toBeGreaterThanOrEqual(60); expect(words).toBeLessThanOrEqual(100);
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
    expect(when("2026-Q2", { view: "original", year: true })).toBe("12 μήνες έως Ιουν 2026");
    expect(period("2026-12-23", true)).toBe("23 Δεκεμβρίου 2026");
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

describe("red for Greece", () => {
  it("means worse, not lower", () => {
    expect(isWorse(50.5, 30, "down", 1)).toBe(true);
    expect(isWorse(7, 9, "down", 1)).toBe(false);
    expect(isWorse(-50.5, -16.9, "up", 1)).toBe(true);
    expect(isWorse(4, 2, "up", 1)).toBe(false);
  });
  it("is off for equal numbers on the page and without a better side", () => {
    expect(isWorse(3.41, 3.44, "up", 1)).toBe(false);
    expect(isWorse(1, 9, undefined, 1)).toBe(false);
  });
  it("needs a euro area value and a better side", () => {
    for (const id of ["tourism_nights", "ecb_deposit_rate", "house_prices"]) { const i = INDICATORS.find((x) => x.id === id)!; expect(lags(i, i.views[0]), id).toBe(false); }
  });
  it("follows the better side wherever a change is coloured", () => { for (const i of INDICATORS) if (i.polarity !== "neutral") expect(i.better, i.id).toBe(i.polarity); });
});

describe("households", () => {
  it.each(["wages" as const, ...COSTS.map((c) => c.id)])("%s: the line ends at the change the pipeline wrote", (id) => {
    const end = line(id).at(-1)!;
    expect(end.p).toBe(costs!.period);
    expect(end.v! - 100).toBeCloseTo(costs!.change[id], 0);
    expect(costs!.sources[id].url).toMatch(/^https:/);
  });
  it("gives hourly and yearly pay, whichever way they point", () => {
    const c = (wages: number, pay: number) => ({ ...costs!, base: "2021", change: { ...costs!.change, prices: 20, wages }, full_time_pay: { year: 2025, change: pay, prices_change: 18 } });
    expect(verdict(c(30, 15))).toBe("Από το 2021 οι τιμές ανέβηκαν 20,0% και οι μισθοί ανά ώρα ανέβηκαν 30,0%. Οι ετήσιοι μισθοί πλήρους απασχόλησης, όμως, ανέβηκαν λιγότερο από τις τιμές: 15,0% έναντι 18,0% έως το 2025.");
    expect(verdict(c(30, 25))).toContain("απασχόλησης ανέβηκαν περισσότερο");
    expect(verdict(c(30, -2))).toContain("έπεσαν 2,0% έως το 2025");
    expect(verdict(c(-1, 25))).toContain("έπεσαν 1,0%");
  });
  it("hides nothing when yearly pay is missing", () => { expect(verdict({ ...costs!, full_time_pay: undefined })).toMatch(/ώρα (ανέβηκαν|έπεσαν) [\d,]+%\.$/); });
  it.each(HARDSHIPS.map((h) => h.id))("%s: Greece and the euro area have a share for the year shown", (id) => {
    for (const g of ["EL", "EA"]) { const v = hardship!.indicators[id].values[g][hardship!.year]; expect(v).toBeGreaterThan(0); expect(v).toBeLessThan(100); }
  });
});

describe("recession risk", () => {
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
    for (const v of ["", "indicators", ...VIEWS]) for (const c of v === "" || v === "indicators" ? [[]] : [[], ["DE", "IT"]]) {
      const u = new URL(href(v, c), "https://example.org");
      expect(readAddress(u.pathname, u.hash)).toEqual({ view: v, countries: c, old: false });
    }
  });
  it("still opens the hash links shared before every view had a folder", () => {
    expect(readAddress(base, "#real-gdp/DE-IT")).toEqual({ view: "real-gdp", countries: ["DE", "IT"], old: true });
    expect(readAddress(base, "#recession")).toMatchObject({ view: "recession", old: true });
    expect(readAddress(base, "#economy")).toMatchObject({ view: "charts", old: true });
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
