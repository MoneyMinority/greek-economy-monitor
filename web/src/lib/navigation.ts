/**
 * Addresses, history and what the reader had open. Every history entry remembers its scroll position, and
 * searches, filters and time ranges survive a visit to another view. It all lives in the tab's session.
 */
import { useState, useSyncExternalStore } from "react";
import { SHOW_RECESSION } from "./features";
import { COUNTRY_NAME, setCountries } from "./countries";
import { bySlug, chartView, INDICATORS, isCategory, slug } from "./indicators";
import { parseParams, readChart, writeParams, type Params } from "./share";

const PREFIX = "gem:";
const memory = new Map<string, unknown>();
function get<T>(key: string, initial: T): T {
  if (!memory.has(key)) try { const s = sessionStorage.getItem(PREFIX + key); if (s != null) memory.set(key, JSON.parse(s)); } catch { /* storage is blocked: memory is enough */ }
  return memory.has(key) ? (memory.get(key) as T) : initial;
}
function put(key: string, value: unknown) {
  memory.set(key, value);
  try { sessionStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* as above */ }
}

function drop(key: string) {
  memory.delete(key);
  try { sessionStorage.removeItem(PREFIX + key); } catch { /* as above */ }
}

/** useState that is still there when the view opens again. */
export function useStored<T>(key: string, initial: T): [T, (v: T) => void] {
  const [value, set] = useState(() => get(key, initial));
  return [value, (v) => { put(key, v); set(v); }];
}

/** The collections an indicator can be opened from. */
export type Collection = "overview" | "charts" | "households" | "recession";
interface Entry { id: number; at: number }
let entry: Entry = { id: 0, at: 0 };
let address = "", anchor = "";
/** Every view with an address of its own, besides the overview. */
export const VIEWS = ["charts", "households", ...(SHOW_RECESSION ? ["recession"] : []), "methodology", ...INDICATORS.map((i) => slug(i.id))];
/** Addresses of hidden views. They are in shared links and in search engines, so they open the overview; the build writes a file for each. */
export const HIDDEN = SHOW_RECESSION ? [] : ["recession"];
const KNOWN = new Set(["", ...VIEWS]);
/** Places inside a view that a link can open: /households/#living-standards. They are ids in the page, so they also work without JavaScript. */
export const ANCHORS: Record<string, string[]> = { households: ["living-standards", "hardship"] };
const listeners = new Set<() => void>();

/**
 * Every view has its own address, /greek-economy/wages/, which the build writes as a real file (prerender.mjs).
 * The one-file version has no folders, so there a view is a hash: #wages.
 */
const FOLDERS = import.meta.env.MODE !== "single", BASE = import.meta.env.BASE_URL;
/** Link to a view: "" is the overview. The second part opens it as the reader had it (share.ts) or at one of its ANCHORS. */
export function href(view: string, to: Params | string = {}): string {
  const extra = typeof to === "string" ? to : writeParams(to);
  if (!FOLDERS) return `#${view}${extra && `?${extra}`}`;
  return view === "" ? BASE : `${BASE}${view}/${extra && `#${extra}`}`;
}
/**
 * Reads an address: /wages/#countries=EL,DE&range=20y, or on the overview and in the one-file version #wages?countries=EL,DE&range=20y.
 * Two older forms are out there in shared links and must keep working: #wages/DE-IT (until 2026-12-29) and /wages/#DE-IT (until
 * the choices had names). Both meant Greece, the euro area and those countries.
 */
export function readAddress(path: string, hash: string, base = BASE): { view: string; params: Params; old: boolean; anchor?: string } {
  const folder = FOLDERS && path.startsWith(base) ? path.slice(base.length).replace(/(^|\/)index\.html$/, "").replace(/\/$/, "") : "";
  const text = hash.replace(/^#/, "");
  const read = (s: string): Params => (s.includes("=") ? parseParams(s) : s ? { countries: ["EL", "EA", ...s.split("-").filter(Boolean)].join(",") } : {});
  const place = (view: string, s: string) => (ANCHORS[view]?.includes(s) ? { params: {}, anchor: s } : { params: read(s) });
  if (HIDDEN.includes(folder || text.split(/[/?]/)[0])) return { view: "", params: {}, old: FOLDERS };
  if (folder) return { view: folder, ...place(folder, text), old: false };
  const [, first = "", second = ""] = text.match(/^([^/?]*)[/?]?(.*)$/)!;
  // The table was on the overview until the end of 2026. Its links open the same table in the tab of the indicators.
  if (first === "indicators") return { view: "charts", params: { view: "table" }, old: FOLDERS };
  const view = first === "economy" ? "charts" : first;
  return { view, ...place(view, second), old: FOLDERS && view !== "" };
}
export const collectionOf = (view: string): Collection | null => (view === "charts" || view === "households" || view === "recession" ? view : view === "" ? "overview" : null);

/** Rises when an address brings its own choices, so that a view that is already open starts again with them. */
let applied = 0;
/**
 * Puts the choices of an address where the view looks for them. An address without any says "as it opens", but only for
 * a history entry that was seen before: a new visit keeps what the reader last chose.
 */
function apply(view: string, params: Params, known: boolean) {
  const has = Object.keys(params).length > 0, ind = bySlug(view);
  if ((!ind && view !== "households" && view !== "charts") || (!has && !known)) return;
  applied++;
  if (view === "charts") {
    put("charts-view", params.view === "table" ? "table" : "charts");
    put("group", isCategory(params.category) ? params.category : "");
    if (!known) put("query", ""); // the search is not in the address, so going back keeps it
    if (params.countries) setCountries(params.countries.toUpperCase().split(",").filter((c) => Object.hasOwn(COUNTRY_NAME, c)));
    return;
  }
  if (!ind) {
    // The first links had no pay in them: they meant hourly pay, and 2021 where they gave no year.
    const first = has && !params.pay;
    put("household-base", params.base ?? (first ? "2021" : null));
    if (first || params.pay === "hourly" || params.pay === "annual") put("household-pay", first ? "hourly" : params.pay); else drop("household-pay");
    if (params.compare) put("household-cost", params.compare.replaceAll("-", "_")); else drop("household-cost");
    return;
  }
  const s = readChart(ind, params), id = ind.id;
  if (s.geos || !has) {
    const geos = s.geos ?? ["EL", "EA"];
    setCountries(geos.filter((g) => g !== "EL" && g !== "EA"));
    put(`hidden:${id}`, ["EL", "EA"].filter((g) => !geos.includes(g)));
  }
  if (s.years == null) drop(`years:${id}`); else put(`years:${id}`, s.years);
  put(`own:${id}`, s.own ?? null);
  put(`view:${id}`, ind.views.findIndex((v) => v.view === (s.view ?? chartView(ind).view)));
  put(`table:${id}`, s.table ?? false);
}
/** Writes the reader's choices into the address of the open view, without a new history entry. Default choices leave it clean. */
export function keepInAddress(view: string, params: Params) {
  if (address !== view || (anchor && !Object.keys(params).length)) return;
  anchor = "";
  const to = href(view, params);
  if ((FOLDERS ? location.pathname + location.hash : location.hash) === to) return;
  try { history.replaceState(history.state, "", to); } catch { /* embedded page */ }
}

function enter(): boolean {
  const known = history.state?.gem as Entry | undefined;
  // /charts/?view=table is accepted too and turns into the usual form, #view=table.
  const asked = new URLSearchParams(location.search), typed = ["view", "category"].filter((k) => asked.has(k)).map((k) => `${k}=${asked.get(k)}`).join("&");
  const read = readAddress(location.pathname, location.hash), now = FOLDERS && read.view === "charts" && !location.hash && typed ? readAddress(location.pathname, `#${typed}`) : read;
  if (now.old && KNOWN.has(now.view)) try { history.replaceState(history.state, "", href(now.view, now.params)); } catch { /* embedded page */ }
  if (known) entry = known;
  else {
    entry = { id: get("last-id", 0) + 1, at: address === "" && entry.id === 0 ? 0 : entry.at + 1 };
    put("last-id", entry.id);
    if (entry.at === 0) put("from", null); // a link opened from elsewhere has no collection behind it
    try { history.replaceState({ ...history.state, gem: entry }, ""); } catch { /* embedded page */ }
  }
  apply(now.view, now.params, known != null);
  address = now.view;
  anchor = now.anchor ?? "";
  const c = collectionOf(address);
  if (c) put("from", { collection: c, entry });
  return known != null;
}

/** Scrolls to the place that the address names. False when it names none. */
export function toAnchor(): boolean {
  const el = anchor && document.getElementById(anchor);
  if (el) el.scrollIntoView();
  return Boolean(el);
}

/** Runs once, before the first render. */
export function startNavigation() {
  try { history.scrollRestoration = "manual"; } catch { /* embedded page */ }
  enter();
  let saved = false; // a link to "#" makes the browser scroll to the top before the event
  const save = () => { if (!saved) put(`scroll:${entry.id}`, Math.round(scrollY)); saved = false; };
  addEventListener("pagehide", save);
  const moved = () => { save(); const before = address; enter(); listeners.forEach((f) => f()); if (anchor && address === before) toAnchor(); };
  addEventListener(FOLDERS ? "popstate" : "hashchange", moved);
  addEventListener("click", (e) => {
    const to = (e.target as Element).closest?.("a")?.getAttribute("href");
    if (e.defaultPrevented || !to?.startsWith(FOLDERS ? BASE : "#") || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    // A link to the open view goes to its top and leaves the reader's choices alone.
    const next = FOLDERS ? readAddress(to.split("#")[0], to.includes("#") ? to.slice(to.indexOf("#")) : "") : readAddress("", to);
    if (next.view === address && !Object.keys(next.params).length) { if (!next.anchor) return scrollTo(0, 0); anchor = next.anchor; toAnchor(); return; }
    if (FOLDERS) { save(); history.pushState(null, "", to); enter(); listeners.forEach((f) => f()); }
    // Inside an embedded frame "#x" can resolve against the host page, so set the hash directly.
    else { save(); saved = true; location.hash = to; }
  });
}
export const useAddress = () => useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, () => address, () => address);
/** Changes when the open view has to start again with the choices of an address. */
export const useApplied = () => useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, () => applied, () => applied);
/** For the build, which writes one file per view. */
export const setAddress = (view: string) => { address = view; };
/** Where this history entry was left, or undefined on a first visit. */
export const savedScroll = () => get<number | undefined>(`scroll:${entry.id}`, undefined);

/** The collection the reader came from, or null after opening a shared link. */
export const cameFrom = (): Collection | null => get<{ collection: Collection } | null>("from", null)?.collection ?? null;
/** Goes back to the same place in that collection, also after visiting several indicators in a row. */
export function goBack(): boolean {
  const from = get<{ entry: Entry } | null>("from", null);
  if (!from || from.entry.at >= entry.at) return false;
  history.go(from.entry.at - entry.at);
  return true;
}
