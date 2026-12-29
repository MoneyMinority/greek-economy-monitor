/**
 * Build step: what the first screen needs from the pipeline's files, so that visitors do not
 * download every full series. It selects values and never calculates any.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";
import type { CountryFile, DataFile, Status, Summary } from "./src/lib/types";

/** Charts at the top of the page start with their whole history. */
const FULL_HISTORY = ["real_gdp", "unemployment_rate", "hicp_inflation"];
const YEARS = 21;

export function summarize(f: DataFile, other?: CountryFile): Summary {
  const { series, derived, ...meta } = f;
  const whole = f.frequency === "IRREGULAR" || FULL_HISTORY.includes(f.id);
  const from = String(Number(f.retrieved_at.slice(0, 4)) - YEARS);
  const source = f.headline === "original" ? series : derived[f.headline] ?? {};
  const recent = Object.fromEntries(Object.entries(source).map(([geo, obs]) =>
    [geo, obs.filter(([p]) => whole || p >= from).map(([p, v]) => [p, v] as [string, number | null])]));
  const { id, name_el, explanation_el, why_it_matters_el, source_url, retrieval, frequency, seasonal_adjustment, headline, headline_values, transformations, next_release_by, retrieved_at } = meta;
  return { id, name_el, explanation_el, why_it_matters_el, source_url, retrieval, frequency, seasonal_adjustment, headline, headline_values, transformations, next_release_by, retrieved_at, recent, countries: Object.keys(other?.values[f.headline] ?? {}).sort() };
}

export function readSummary(dataDir: string): { updated: string; indicators: Record<string, Summary> } {
  const dir = join(dataDir, "processed");
  const status = JSON.parse(readFileSync(join(dataDir, "status.json"), "utf8")) as Status;
  const files = readdirSync(dir).filter((n) => n.endsWith(".json")).map((n) => JSON.parse(readFileSync(join(dir, n), "utf8")) as DataFile);
  return { updated: status.last_successful_update, indicators: Object.fromEntries(files.map((f) => {
    const path = join(dir, "countries", `${f.id}.json`);
    return [f.id, summarize(f, existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) as CountryFile : undefined)];
  })) };
}

export function dataSummary(dataDir: string): Plugin {
  const id = "virtual:data-summary";
  return {
    name: "data-summary",
    resolveId: (x) => (x === id ? `\0${id}` : undefined),
    load(x) { if (x === `\0${id}`) return `export default JSON.parse(${JSON.stringify(JSON.stringify(readSummary(dataDir)))})`; },
  };
}
