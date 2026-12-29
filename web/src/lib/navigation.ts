/**
 * Addresses, history and what the reader had open. Every history entry remembers its scroll position, and
 * searches, filters and time ranges survive a visit to another view. It all lives in the tab's session.
 */
import { useState, useSyncExternalStore } from "react";
import { setCountries } from "./countries";
import { INDICATORS, slug } from "./indicators";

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

/** useState that is still there when the view opens again. */
export function useStored<T>(key: string, initial: T): [T, (v: T) => void] {
  const [value, set] = useState(() => get(key, initial));
  return [value, (v) => { put(key, v); set(v); }];
}

/** The collections an indicator can be opened from. */
export type Collection = "overview" | "charts" | "households" | "recession";
interface Entry { id: number; at: number }
let entry: Entry = { id: 0, at: 0 };
let address = "";
/** Every view with an address of its own, besides the overview. */
export const VIEWS = ["charts", "households", "recession", "methodology", ...INDICATORS.map((i) => slug(i.id))];
const KNOWN = new Set(VIEWS);
const listeners = new Set<() => void>();

/**
 * Every view has its own address, /greek-economy/wages/, which the build writes as a real file (prerender.mjs).
 * The one-file version has no folders, so there a view is a hash: #wages.
 */
const FOLDERS = import.meta.env.MODE !== "single", BASE = import.meta.env.BASE_URL;
/** Link to a view: "" is the overview, "indicators" the table on it. `countries` opens the chart with them. */
export function href(view: string, countries: string[] = []): string {
  const extra = countries.join("-");
  if (!FOLDERS) return `#${view}${extra && `/${extra}`}`;
  return view === "" ? BASE : view === "indicators" ? `${BASE}#indicators` : `${BASE}${view}/${extra && `#${extra}`}`;
}
/** Reads an address. Until 2026-12-29 every view was a hash on the overview, and those links must keep working. */
export function readAddress(path: string, hash: string, base = BASE): { view: string; countries: string[]; old: boolean } {
  const folder = FOLDERS && path.startsWith(base) ? path.slice(base.length).replace(/(^|\/)index\.html$/, "").replace(/\/$/, "") : "";
  const [first = "", second = ""] = hash.replace(/^#/, "").split("/");
  const list = (s: string) => s.split("-").filter(Boolean);
  if (folder) return { view: folder, countries: list(first), old: false };
  const view = first === "economy" ? "charts" : first;
  return { view, countries: list(second), old: FOLDERS && view !== "" && view !== "indicators" };
}
export const collectionOf = (view: string): Collection | null => (view === "charts" || view === "households" || view === "recession" ? view : view === "" || view === "indicators" ? "overview" : null);

function enter(): boolean {
  const known = history.state?.gem as Entry | undefined;
  const now = readAddress(location.pathname, location.hash);
  if (now.old && KNOWN.has(now.view)) try { history.replaceState(history.state, "", href(now.view, now.countries)); } catch { /* embedded page */ }
  if (known) entry = known;
  else {
    entry = { id: get("last-id", 0) + 1, at: address === "" && entry.id === 0 ? 0 : entry.at + 1 };
    put("last-id", entry.id);
    if (entry.at === 0) put("from", null); // a link opened from elsewhere has no collection behind it
    try { history.replaceState({ ...history.state, gem: entry }, ""); } catch { /* embedded page */ }
  }
  if (now.countries.length && !known) setCountries(now.countries);
  address = now.view;
  const c = collectionOf(address);
  if (c) put("from", { collection: c, entry });
  return known != null;
}

/** Runs once, before the first render. */
export function startNavigation() {
  try { history.scrollRestoration = "manual"; } catch { /* embedded page */ }
  enter();
  let saved = false; // a link to "#" makes the browser scroll to the top before the event
  const save = () => { if (!saved) put(`scroll:${entry.id}`, Math.round(scrollY)); saved = false; };
  addEventListener("pagehide", save);
  const moved = () => { save(); enter(); listeners.forEach((f) => f()); };
  addEventListener(FOLDERS ? "popstate" : "hashchange", moved);
  addEventListener("click", (e) => {
    const to = (e.target as Element).closest?.("a")?.getAttribute("href");
    if (e.defaultPrevented || !to?.startsWith(FOLDERS ? BASE : "#") || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (FOLDERS) {
      if (location.pathname + location.hash === to) scrollTo(0, 0); else { save(); history.pushState(null, "", to); enter(); listeners.forEach((f) => f()); }
    // Inside an embedded frame "#x" can resolve against the host page, so set the hash directly.
    } else if (location.hash.slice(1) === to.slice(1)) scrollTo(0, 0); else { save(); saved = true; location.hash = to; }
  });
}
export const useAddress = () => useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, () => address, () => address);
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
