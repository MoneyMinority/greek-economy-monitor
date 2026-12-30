/**
 * What a reader chose, as text for the address: countries=EL,ES,PT&range=20y. One place writes it and one place reads it.
 * Everything that comes from an address is checked here; a part that makes no sense is dropped and the rest still works.
 */
import { COUNTRY_NAME, MAX_EXTRA } from "./countries";
import type { Indicator } from "./indicators";
import type { Geo, Transformation } from "./types";

export type Params = Record<string, string>;
export const parseParams = (text: string): Params => Object.fromEntries(text.split("&").flatMap((part) => {
  const i = part.indexOf("=");
  if (i < 1) return [];
  let v = part.slice(i + 1);
  try { v = decodeURIComponent(v); } catch { return []; }
  return [[part.slice(0, i).toLowerCase(), v.trim()]];
}));
/** The values are codes, years and words of our own, so nothing needs escaping and the commas stay readable. */
export const writeParams = (p: Params) => Object.entries(p).map(([k, v]) => `${k}=${v}`).join("&");

/** Names of the units in an address. They never change, because old links hold them. */
const VIEW: Record<Transformation, string> = {
  original: "level", yoy_pct: "yoy", yoy_pct_avg3: "yoy-3m", qoq_pct: "qoq", mom_pct: "mom", change: "change", change_1y: "change-1y",
  rolling_avg_3: "average-3m", rolling_sum_12: "sum-12m", index_100: "index",
};
export const RANGES = [1, 3, 5, 10, 20, 0];
export const DEFAULT_YEARS = 10;

export interface ChartState { geos: Geo[]; years: number; /** First and last year; replaces `years`. */ own: [number, number] | null; view: Transformation; table: boolean }
export function writeChart(ind: Indicator, s: ChartState, start: Transformation): Params {
  return {
    countries: s.geos.join(","),
    ...(s.own ? { from: String(s.own[0]), to: String(s.own[1]) } : { range: s.years ? `${s.years}y` : "all" }),
    ...(ind.views.length > 1 && s.view !== start ? { view: VIEW[s.view] } : {}),
    ...(s.table ? { show: "table" } : {}),
  };
}
const year = (v: string | undefined) => (v && /^(19|20|21)\d\d$/.test(v) ? Number(v) : null);
export function readChart(ind: Indicator, p: Params): Partial<ChartState> {
  const out: Partial<ChartState> = {};
  const codes = [...new Set((p.countries ?? "").toUpperCase().split(","))].filter((c) => c === "EL" || c === "EA" || Object.hasOwn(COUNTRY_NAME, c));
  let room = MAX_EXTRA;
  const geos = codes.filter((c) => c === "EL" || c === "EA" || room-- > 0);
  if (geos.length) out.geos = geos;
  const from = year(p.from), to = year(p.to);
  if (from && to && from <= to) out.own = [from, to];
  const years = p.range === "all" ? 0 : Number(p.range?.match(/^(\d+)y$/)?.[1] ?? NaN);
  if (RANGES.includes(years)) out.years = years;
  const view = ind.views.find((v) => VIEW[v.view] === p.view);
  if (view) out.view = view.view;
  if (p.show === "table") out.table = true;
  return out;
}
