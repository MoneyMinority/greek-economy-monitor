/**
 * Addresses, history and what the reader had open. Every history entry remembers its scroll position, and
 * searches, filters and time ranges survive a visit to another view. It all lives in the tab's session.
 */
import { useState, useSyncExternalStore } from "react";
import { setCountries } from "./countries";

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

/** The two collections an indicator can be opened from. The old address #economy still works. */
export type Collection = "overview" | "charts" | "households" | "recession";
interface Entry { id: number; at: number }
let entry: Entry = { id: 0, at: 0 };
let address = "";
const listeners = new Set<() => void>();

export const viewOf = (hash: string) => { const v = hash.replace(/^#/, "").split("/")[0]; return v === "economy" ? "charts" : v; };
export const collectionOf = (view: string): Collection | null => (view === "charts" || view === "households" || view === "recession" ? view : view === "" || view === "indicators" ? "overview" : null);

function enter(): boolean {
  const known = history.state?.gem as Entry | undefined;
  if (known) entry = known;
  else {
    entry = { id: get("last-id", 0) + 1, at: address === "" && entry.id === 0 ? 0 : entry.at + 1 };
    put("last-id", entry.id);
    if (entry.at === 0) put("from", null); // a link opened from elsewhere has no collection behind it
    try { history.replaceState({ ...history.state, gem: entry }, ""); } catch { /* embedded page */ }
  }
  const [, countries] = location.hash.slice(1).split("/");
  if (countries && !known) setCountries(countries.split("-"));
  address = viewOf(location.hash);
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
  addEventListener("hashchange", () => { save(); enter(); listeners.forEach((f) => f()); });
  // Inside an embedded frame "#x" can resolve against the host page, so set the hash directly.
  addEventListener("click", (e) => {
    const href = (e.target as Element).closest?.("a")?.getAttribute("href");
    if (e.defaultPrevented || !href?.startsWith("#") || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (location.hash.slice(1) === href.slice(1)) scrollTo(0, 0); else { save(); saved = true; location.hash = href; }
  });
}
export const useAddress = () => useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, () => address, () => "");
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
