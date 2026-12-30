/**
 * Build step for the pipeline's files. It selects values and never calculates any.
 *
 * - The summary for the first screen goes into index.html as JSON. The scripts therefore keep their
 *   names when only the data change, and a page that is already open does not lose its files.
 * - The full series go to data/<id>.json, an address that stays the same after every update.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";
import { CHART_VIEW } from "./src/lib/chart-view";
import { SHOW_RECESSION } from "./src/lib/features";
import type { Costs, CountryFile, DataFile, Hardship, HardshipFile, Monitor, Status, Summary } from "./src/lib/types";

/** Charts at the top of the page start with their whole history. */
const FULL_HISTORY = ["real_gdp", "unemployment_rate", "hicp_inflation"];
const YEARS = 21;

/**
 * Countries whose newest period in common with Greece is not the one of the comparison, for example because they publish later.
 * Not older than a year before it. Selects, never fills in.
 */
function shared(f: DataFile, other: CountryFile) {
  const { view, period } = other.comparison, greek = new Map((view === "original" ? f.series : f.derived[view] ?? {}).EL?.map(([p, v]) => [p, v]));
  const from = String(Number(period.slice(0, 4)) - 1) + period.slice(4);
  return Object.fromEntries(Object.entries(other.values[view] ?? {}).flatMap(([geo, obs]) => {
    const i = other.periods.findLastIndex((p, k) => p >= from && obs[k] != null && greek.get(p) != null);
    return i < 0 || other.periods[i] === period ? [] : [[geo, { period: other.periods[i], el: greek.get(other.periods[i])!, other: obs[i]! }]];
  }));
}

export function summarize(f: DataFile, other?: CountryFile): Summary {
  const { series, derived, ...meta } = f;
  const yearly = f.frequency === "A"; // a few dozen values: whole history and the marks of the source
  const whole = f.frequency === "IRREGULAR" || yearly || FULL_HISTORY.includes(f.id);
  const from = String(Number(f.retrieved_at.slice(0, 4)) - YEARS);
  const cut = (view: string) => Object.fromEntries(Object.entries(view === "original" ? series : derived[view] ?? {}).map(([geo, obs]) =>
    [geo, obs.filter(([p]) => whole || p >= from).map(([p, v]) => [p, v] as [string, number | null])]));
  const { id, name_el, explanation_el, why_it_matters_el, source_url, source_label_el, computed, retrieval, frequency, seasonal_adjustment, headline, headline_values, transformations, next_release_by, retrieved_at } = meta;
  const view = CHART_VIEW[id];
  const marks = yearly ? Object.fromEntries(Object.entries(series).map(([geo, obs]) => [geo, Object.fromEntries(obs.flatMap(([p, , flag], i) => (flag && !(i === 0 && flag === "b") ? [[p, flag]] : [])))])) : undefined;
  return { marks, id, name_el, explanation_el, why_it_matters_el, source_url, source_label_el, computed, retrieval, frequency, seasonal_adjustment, headline, headline_values, transformations, next_release_by, retrieved_at, recent: cut(headline), line: view && { view, recent: cut(view) }, countries: Object.keys(other?.values[f.headline] ?? {}).sort(), comparison: other && { ...other.comparison, shared: shared(f, other) } };
}

/**
 * The page needs the other countries only next to Greece, so it gets one year of each: the newest in common, not older than a year before the Greek one.
 * Selects, never fills in.
 */
export function sharesOf(h?: HardshipFile): Hardship | undefined {
  if (!h) return undefined;
  return { ...h, indicators: Object.fromEntries(Object.entries(h.indicators).map(([id, { countries, ...i }]) => {
    const el = i.values.EL ?? {}, last = Object.keys(el).filter((y) => el[y] != null).sort().at(-1);
    const areas = { ...Object.fromEntries(Object.entries(i.values).filter(([g]) => g !== "EL")), ...countries };
    return [id, { ...i, comparison: Object.fromEntries(Object.entries(areas).flatMap(([geo, obs]) => {
      const year = Object.keys(obs).filter((y) => last && y >= String(+last - 1) && obs[y] != null && el[y] != null).sort().at(-1);
      return year ? [[geo, { period: year, el: el[year]!, other: obs[year]! }]] : [];
    })) }];
  })) };
}

/** The recession page shows 20 years, so older values stay out of the page. */
function recent(m?: Monitor): Monitor | undefined {
  if (!m) return undefined;
  const from = String(Number(m.retrieved_at.slice(0, 4)) - YEARS);
  return { ...m, indicators: Object.fromEntries(Object.entries(m.indicators).map(([id, i]) => [id, { ...i, series: i.series.filter(([p]) => p >= from) }])) };
}

export function readSummary(dataDir: string, monitor = SHOW_RECESSION): { updated: string; indicators: Record<string, Summary>; costs?: Costs; hardship?: Hardship; monitor?: Monitor } {
  const dir = join(dataDir, "processed");
  const status = JSON.parse(readFileSync(join(dataDir, "status.json"), "utf8")) as Status;
  const files = readdirSync(dir).filter((n) => n.endsWith(".json")).map((n) => JSON.parse(readFileSync(join(dir, n), "utf8")) as DataFile);
  const extra = <T>(...name: string[]) => { const path = join(dataDir, ...name); return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) as T : undefined; };
  return { updated: status.last_successful_update, costs: extra<Costs>("households", "costs.json"), hardship: sharesOf(extra<HardshipFile>("households", "hardship.json")), monitor: monitor ? recent(extra<Monitor>("recession", "monitor.json")) : undefined, indicators: Object.fromEntries(files.map((f) => {
    const path = join(dir, "countries", `${f.id}.json`);
    return [f.id, summarize(f, existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) as CountryFile : undefined)];
  })) };
}

const SUMMARY = "virtual:data-summary", FILES = "virtual:data-files";

export function dataFiles(dataDir: string, single: boolean): Plugin {
  const dir = join(dataDir, "processed");
  const names = () => [...readdirSync(dir), ...(existsSync(join(dir, "countries")) ? readdirSync(join(dir, "countries")).map((n) => `countries/${n}`) : [])].filter((n) => n.endsWith(".json"));
  const small = (name: string) => JSON.stringify(JSON.parse(readFileSync(join(dir, name), "utf8")));
  let inline = single, test = false;
  return {
    name: "data-files",
    configResolved(c) { test = c.mode === "test"; inline = single || test; },
    resolveId: (x) => (x === SUMMARY || x === FILES ? `\0${x}` : undefined),
    load(x, options) {
      const here = inline || options?.ssr; // no page and no server to read from: the one-file version, tests, prerender
      if (x === `\0${SUMMARY}`) return `export default JSON.parse(${here ? JSON.stringify(JSON.stringify(readSummary(dataDir, SHOW_RECESSION || test))) : 'document.getElementById("data-summary").textContent'})`;
      if (x !== `\0${FILES}`) return;
      return here
        ? `const files = {${names().map((n) => `${JSON.stringify(n)}: () => import(${JSON.stringify(join(dir, n))})`).join(",")}};\nexport const loadFile = async (name) => (await files[name]()).default;`
        : `export async function loadFile(name, version) {
  const r = await fetch(import.meta.env.BASE_URL + "data/" + name + "?v=" + version);
  if (!r.ok) throw new Error(name + ": " + r.status);
  return r.json();
}`;
    },
    transformIndexHtml() {
      return inline ? [] : [{ tag: "script", attrs: { type: "application/json", id: "data-summary" }, children: JSON.stringify(readSummary(dataDir)).replaceAll("<", "\\u003c"), injectTo: "body" }];
    },
    generateBundle() {
      if (!inline) for (const n of names()) this.emitFile({ type: "asset", fileName: `data/${n}`, source: small(n) });
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const n = req.url?.match(/^\/data\/([\w/]+\.json)/)?.[1];
        if (!n || !names().includes(n)) return next();
        res.setHeader("Content-Type", "application/json").end(small(n));
      });
    },
  };
}
