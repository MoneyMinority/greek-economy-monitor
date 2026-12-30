/** Wages next to prices in Greece, on one base. The pipeline writes the indices; this file moves them to the base year that the reader picks. */
import summary from "virtual:data-summary";
import { toPoints, type Point } from "./data";
import { num } from "./format";
import type { Costs, Hardship } from "./types";

export const costs: Costs | undefined = summary.costs;
export type Cost = "prices" | "food" | "rents" | "energy" | "house_prices";
/** `indicator` is the page with more about it. */
export const COSTS: { id: Cost; name: string; note: string; indicator?: string }[] = [
  { id: "prices", name: "Όλες οι τιμές", note: "γενικός πληθωρισμός", indicator: "hicp_inflation" },
  { id: "food", name: "Τρόφιμα", note: "και μη αλκοολούχα ποτά", indicator: "food_inflation" },
  { id: "rents", name: "Ενοίκια", note: "παλιά και νέα συμβόλαια" },
  { id: "energy", name: "Ενέργεια στο σπίτι", note: "ρεύμα, αέριο, πετρέλαιο θέρμανσης" },
  { id: "house_prices", name: "Τιμές διαμερισμάτων", note: "για αγορά", indicator: "house_prices" },
];
type Series = Cost | "wages";
const at = (id: Series, period: string) => costs?.values[id]?.[costs.periods.indexOf(period)] ?? null;
/** Average of the four quarters. No value when one of them is missing. */
export function yearAverage(id: Series, year: string): number | null {
  const q = [1, 2, 3, 4].map((n) => at(id, `${year}-Q${n}`));
  return q.every((v) => v != null) ? q.reduce((a, v) => a! + v!, 0)! / 4 : null;
}
/** Change in percent from the average of a year to the newest quarter that all series share. Null when the series does not cover the year. */
export function changeSince(id: Series, base: string): number | null {
  const now = costs && at(id, costs.period), then = yearAverage(id, base);
  return now == null || then == null ? null : (now / then - 1) * 100;
}
/** The series with the average of the base year at 100. */
export function line(id: Series, base: string): Point[] {
  const then = yearAverage(id, base);
  if (!costs || then == null) return [];
  const all = costs.periods.map((p, i) => [p, costs.values[id]?.[i] ?? null] as [string, number | null]).filter(([p]) => p <= costs.period);
  const first = all.findIndex((o) => o[1] != null);
  return toPoints(all.slice(first).map(([p, v]) => [p, v == null ? null : (v / then) * 100]), false);
}

export const DEFAULT_BASE = costs?.base ?? "2021";
/** Whole years before the newest one, with both pay and prices. Without these two there is no comparison to show. */
export const BASES: string[] = [...new Set(costs?.periods.map((p) => p.slice(0, 4)))].filter((y) => y < costs!.period.slice(0, 4) && changeSince("wages", y) != null && changeSince("prices", y) != null);
/** Offered first, with the reason that the year is a useful start. */
export const KNOWN_BASES = [["2009", "Πριν από την κρίση"], ["2015", "Capital controls"], ["2019", "Πριν από την πανδημία"], ["2021", "Πριν από την πληθωριστική έξαρση"], ["2023", ""]].filter(([y]) => BASES.includes(y));

/** Yearly full-time pay, pay per hour and prices, all from the same year to the same year. Null when no later year of yearly pay exists. */
export function yearlyPay(base: string): { year: string; pay: number; hourly: number; prices: number } | null {
  const f = costs?.full_time_pay, year = String(f?.year);
  if (!f?.values?.[base] || !f.values[year] || base >= year) return null;
  const rise = (id: Series) => { const a = yearAverage(id, base), b = yearAverage(id, year); return a && b ? (b / a - 1) * 100 : null; };
  const hourly = rise("wages"), prices = rise("prices");
  return hourly == null || prices == null ? null : { year, pay: (f.values[year] / f.values[base] - 1) * 100, hourly, prices };
}

/** "αυξήθηκε κατά 3,0%", "μειώθηκε κατά 3,0%" or "έμεινε σχεδόν αμετάβλητο", never "αυξήθηκε κατά −3%". */
type Words = [up: string, down: string, same: string];
const HOURLY: Words = ["αυξήθηκε κατά ", "μειώθηκε κατά ", "έμεινε σχεδόν αμετάβλητο"], PRICES: Words = ["αυξήθηκαν κατά ", "μειώθηκαν κατά ", "έμειναν σχεδόν αμετάβλητες"];
const way = (v: number) => Math.sign(Number(v.toFixed(1)));
/** Text in pieces; the pieces at odd places are the figures. */
export function moved(v: number, [up, down, same]: Words): [string, string] {
  return way(v) === 0 ? [same, ""] : [way(v) > 0 ? up : down, `${num(Math.abs(v), 1)}%`];
}
export function opening(base: string, wages: number, prices: number): string[] {
  const [w, wn] = moved(wages, HOURLY), [p, pn] = way(prices) !== 0 && way(prices) === way(wages) ? ["κατά ", moved(prices, PRICES)[1]] : moved(prices, PRICES);
  return [`Από το ${base}, το μέσο μικτό ωρομίσθιο στην Ελλάδα ${w}`, wn, `, ενώ οι τιμές ${p}`, pn, ". Τι συνέβη όμως με τα τρόφιμα, την ενέργεια και τη στέγαση;"];
}

export const hardship: Hardship | undefined = summary.hardship;
/** Shares of the population. People living in such households, not households. */
export const HARDSHIPS: { id: string; name: string; note: string }[] = [
  { id: "unexpected_expense", name: "Έκτακτο έξοδο", note: "δεν μπορούν να το καλύψουν με δικά τους χρήματα" },
  { id: "no_holiday", name: "Διακοπές", note: "δεν μπορούν να πληρώσουν μία εβδομάδα τον χρόνο" },
  { id: "utility_arrears", name: "Λογαριασμοί που καθυστέρησαν", note: "ρεύμα, νερό ή θέρμανση, έστω μία φορά σε 12 μήνες" },
  { id: "housing_overburden", name: "Ακριβή στέγη", note: "παίρνει πάνω από το 40% του εισοδήματος" },
];
