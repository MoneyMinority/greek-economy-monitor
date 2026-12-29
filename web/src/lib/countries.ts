/** The reader's extra countries. One choice for all charts, and one colour per country while it is chosen. */
import { useSyncExternalStore } from "react";

export const COUNTRY_NAME: Record<string, string> = {
  AT: "Αυστρία", BE: "Βέλγιο", BG: "Βουλγαρία", HR: "Κροατία", CY: "Κύπρος", CZ: "Τσεχία", DK: "Δανία", EE: "Εσθονία", FI: "Φινλανδία", FR: "Γαλλία",
  DE: "Γερμανία", HU: "Ουγγαρία", IE: "Ιρλανδία", IT: "Ιταλία", LV: "Λετονία", LT: "Λιθουανία", LU: "Λουξεμβούργο", MT: "Μάλτα", NL: "Ολλανδία",
  PL: "Πολωνία", PT: "Πορτογαλία", RO: "Ρουμανία", SK: "Σλοβακία", SI: "Σλοβενία", ES: "Ισπανία", SE: "Σουηδία", EU27: "ΕΕ των 27",
};
/** Offered first, chosen by the owner. */
export const FIRST = ["DE", "IT", "BG", "CY"];
export const geoName = (geo: string) => (geo === "EL" ? "Ελλάδα" : geo === "EA" ? "Ευρωζώνη" : COUNTRY_NAME[geo] ?? geo);

/** Greece, the euro area and four more: beyond six lines a chart stops being readable. */
export const MAX_EXTRA = 4;
export type Slots = readonly (string | null)[];
const NONE: Slots = Array(MAX_EXTRA).fill(null);
let slots = NONE;
const listeners = new Set<() => void>();
function set(next: Slots) { slots = next; listeners.forEach((f) => f()); }

export const getSlots = () => slots;
export const chosen = () => slots.filter((c): c is string => c != null);
/** A new country takes the first free colour; the others keep theirs. */
export function addCountry(code: string) { const i = slots.indexOf(null); if (i >= 0 && !slots.includes(code) && code in COUNTRY_NAME) set(slots.map((c, j) => (j === i ? code : c))); }
export function removeCountry(code: string) { set(slots.map((c) => (c === code ? null : c))); }
/** From a shared link, such as "DE-IT". */
export function setCountries(codes: string[]) { set(NONE); codes.forEach(addCountry); }
export const useSlots = () => useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, getSlots, getSlots);

/** Colour name of a series: EL, EA, C1 to C4. */
export const colourKey = (geo: string) => (geo === "EL" || geo === "EA" ? geo : `C${slots.indexOf(geo) + 1}`);
