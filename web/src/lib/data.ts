/**
 * Data layer. The pipeline calculates every number; this file only reads them.
 * The summary comes with the page, a full series is loaded when an indicator opens.
 * A value that is missing stays missing.
 */
import summary from "virtual:data-summary";
import { loadFile } from "virtual:data-files";
import { time } from "./format";
import type { CountryFile, DataFile, Geo, Observation, Summary, Transformation } from "./types";

export type { Geo } from "./types";
export interface Point { p: string; t: number; v: number | null }

/** Name of the source for visitors. */
export const sourceName = (f: Summary) => f.source_label_el ?? (f.retrieval.provider === "ecb" ? "ΕΚΤ" : "Eurostat");
/** True when the shown numbers are our own calculation and not the source's. */
export const ours = (f: Summary, view: Transformation) => view !== "original" || Boolean(f.computed);
/** Undefined when the pipeline has no validated file for the indicator. */
export const info = (id: string): Summary | undefined => summary.indicators[id];
export const updatedAt = summary.updated.slice(0, 10);

const version = summary.updated.replace(/\D/g, "").slice(0, 14);
/** One short retry, for a connection that drops for a moment. A longer failure is shown to the reader. */
async function read<T>(name: string): Promise<T> {
  try { return await loadFile<T>(name, version); } catch { await new Promise((r) => setTimeout(r, 500)); return loadFile<T>(name, version); }
}

const full = new Map<string, DataFile>(), others = new Map<string, CountryFile>(), pending = new Map<string, Promise<void>>();
/** Requests in progress are shared, a failed one can be repeated, and nothing is downloaded twice. */
function once<T>(store: Map<string, T>, id: string, name: string): Promise<void> {
  if (store.has(id)) return Promise.resolve();
  if (!pending.has(name)) pending.set(name, read<T>(name).then((f) => { store.set(id, f); }).finally(() => pending.delete(name)));
  return pending.get(name)!;
}
export const isLoaded = (id: string) => full.has(id);
export const load = (id: string) => once(full, id, `${id}.json`);
export const countriesLoaded = (id: string) => others.has(id);
/** Downloaded only when the reader compares with another country. */
export const loadCountries = (id: string) => once(others, id, `countries/${id}.json`);

/** What the reader should know before comparing these countries. */
export function countryNotes(id: string, geos: Geo[]): { geo: Geo | null; text: string }[] {
  const f = others.get(id);
  if (!f || !geos.length) return [];
  return [{ geo: null, text: f.common_notes.join(" ") }, ...geos.map((geo) => ({ geo, text: (f.notes[geo] ?? []).join(" ") }))].filter((n) => n.text);
}
function countryObservations(f: CountryFile, geo: Geo, view: Transformation): Observation[] {
  const v = f.values[view]?.[geo] ?? [];
  const all = f.periods.map((p, i) => [p, v[i] ?? null] as Observation);
  const has = all.map((o) => o[1] != null);
  return has.includes(true) ? all.slice(has.indexOf(true), has.lastIndexOf(true) + 1) : [];
}

function nextPeriod(p: string): string {
  const q = p.match(/^(\d{4})-Q(\d)$/);
  if (q) return q[2] === "4" ? `${+q[1] + 1}-Q1` : `${q[1]}-Q${+q[2] + 1}`;
  if (/^\d{4}$/.test(p)) return String(+p + 1);
  const [y, m] = p.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

/** Regular series get an explicit null for every missing period, so gaps stay gaps. */
export function toPoints(obs: Observation[], irregular: boolean): Point[] {
  const out: Point[] = [];
  for (const [p, v] of obs) {
    if (!irregular && out.length) {
      let e = nextPeriod(out[out.length - 1].p);
      while (e < p) { out.push({ p: e, t: time(e), v: null }); e = nextPeriod(e); }
    }
    out.push({ p, t: time(p), v });
  }
  return out;
}

const memo = new Map<string, Point[]>();
/** Before the full file arrives only the recent headline series exists. */
export function series(id: string, geo: Geo, view: Transformation): Point[] {
  const f = full.get(id), s = info(id);
  if (geo !== "EL" && geo !== "EA") {
    const o = others.get(id), k = `${id}|${geo}|${view}`;
    if (!o) return [];
    if (!memo.has(k)) memo.set(k, toPoints(countryObservations(o, geo, view), false));
    return memo.get(k)!;
  }
  const key = `${id}|${geo}|${view}|${f ? "full" : "recent"}`;
  if (!memo.has(key)) {
    const obs = f ? (view === "original" ? f.series : f.derived[view])?.[geo] : view === s?.headline ? s.recent[geo] : view === s?.line?.view ? s.line.recent[geo] : undefined;
    memo.set(key, obs ? toPoints(obs, s?.frequency === "IRREGULAR") : []);
  }
  return memo.get(key)!;
}

const MARK: Record<string, string> = { p: "Προσωρινά στοιχεία", e: "Εκτιμήσεις", b: "Διακοπή συγκρισιμότητας" };
/** What the source says about single years, in words: "Προσωρινά στοιχεία: 2024, 2025." Only years that are shown. */
export function markText(all: Record<string, Record<string, string>> | undefined, shown: (geo: Geo, year: string) => boolean = () => true): string {
  const years = new Map<string, Set<string>>();
  for (const [geo, marks] of Object.entries(all ?? {})) for (const [y, flags] of Object.entries(marks)) if (shown(geo, y)) for (const f of flags) if (MARK[f]) years.set(f, (years.get(f) ?? new Set()).add(y));
  return [...years].map(([f, y]) => `${MARK[f]}: ${[...y].sort().join(", ")}.`).join(" ");
}

export const lastPoint = (s: Point[]): Point | undefined => s.filter((x) => x.v != null).at(-1);

/** Estimated latest date of the next release. Two indicators have one date per adjustment ("EL.CA"); the first counts. */
export function nextRelease(id: string, geo: Geo): string | null {
  const all = Object.entries(info(id)?.next_release_by ?? {}).filter(([k, d]) => d && k.split(".")[0] === geo).map(([, d]) => d!);
  return all.sort()[0] ?? null;
}

/** True when the release that should have replaced the latest value is late. */
export function isOverdue(id: string, geo: Geo, today = new Date().toISOString().slice(0, 10)): boolean {
  const due = nextRelease(id, geo);
  return due != null && today > due;
}

const YEAR = 365.25 * 864e5;
export const END = time(updatedAt);

/** Points inside the last `years` years. 0 means everything. Rate changes keep the level valid at the start. */
export function clip(s: Point[], years: number, step = false): Point[] {
  if (!years) return s;
  const from = END - years * YEAR;
  // A yearly value belongs to the whole year, so ten years are ten values.
  const i = s.findIndex((x) => (/^\d{4}$/.test(x.p) ? Date.UTC(+x.p + 1, 0, 1) > from : x.t >= from));
  if (step) {
    const before = s.filter((x) => x.t < from).at(-1);
    return [...(before ? [{ ...before, t: from }] : []), ...(i < 0 ? [] : s.slice(i))];
  }
  return i < 0 ? [] : s.slice(i);
}

export interface Range { min: number; max: number; q1: number; q3: number; pos: number; band: [number, number]; /** Share of the earlier observations that are lower, 0 to 100. */ above: number; /** Year of the first observation when the history is shorter than 20 years. */ since: number | null }
/** Where the latest value sits inside its own last 20 years. */
export function historicRange(s: Point[], step = false): Range | null {
  let w = clip(s, 20, step);
  if (step && w.length) {
    const m: Point[] = [];
    for (let t = END - 20 * YEAR; t <= END; t += YEAR / 12) {
      const x = w.filter((k) => k.t <= t).at(-1);
      if (x) m.push(x);
    }
    m.push(w[w.length - 1]);
    w = m;
  }
  const v = w.map((x) => x.v).filter((x): x is number => x != null);
  if (v.length < 24) return null;
  const last = v[v.length - 1], first = w.find((x) => x.v != null)!;
  const a = [...v].sort((x, y) => x - y);
  const [min, max] = [a[0], a[a.length - 1]];
  const at = (q: number) => a[Math.round(q * (a.length - 1))];
  const k = (x: number) => ((x - min) / (max - min || 1)) * 100;
  return { min, max, q1: at(0.25), q3: at(0.75), pos: k(last), band: [k(at(0.25)), k(at(0.75))],
    above: Math.round((v.slice(0, -1).filter((x) => x < last).length / (v.length - 1)) * 100), since: first.t > END - 19 * YEAR ? new Date(first.t).getUTCFullYear() : null };
}

export interface Window { from: number; to: number }
/** Points between two dates. A step series also keeps the level that was valid at the start. */
export function between(s: Point[], w: Window, step = false): Point[] {
  const inside = s.filter((x) => x.t >= w.from && x.t <= w.to);
  const before = step ? s.filter((x) => x.t < w.from).at(-1) : undefined;
  return before ? [{ ...before, t: w.from }, ...inside] : inside;
}
