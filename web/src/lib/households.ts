/** Wages next to prices in Greece, on one base. The pipeline writes the indices; this file moves them to the base year that the reader picks and works out what pay can buy. */
import summary from "virtual:data-summary";
import { toPoints, type Point } from "./data";
import { num, period } from "./format";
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
/** Which pay the page compares with prices. Everything on the page then covers the period of that pay. */
export type Pay = "annual" | "hourly";
type Series = Cost | "wages" | "salary";
interface PayText { series: Series; name: string; note: string; subject: string; of: string; same: string }
export const PAY: Record<Pay, PayText> = {
  annual: { series: "salary", name: "Ετήσιος μισθός", note: "μέσος μικτός, πλήρους απασχόλησης", subject: "ο μέσος μικτός ετήσιος μισθός", of: "του μέσου μισθού", same: "παρέμεινε αμετάβλητος" },
  hourly: { series: "wages", name: "Ωρομίσθιο", note: "μέσο μικτό, πριν από φόρους", subject: "το μέσο μικτό ωρομίσθιο", of: "του μέσου ωρομισθίου", same: "παρέμεινε αμετάβλητο" },
};
const isYear = (p: string) => /^\d{4}$/.test(p);
const at = (id: Series, p: string) => costs?.values[id]?.[costs.periods.indexOf(p)] ?? null;
/** The yearly figure that the pipeline stores: the official average for prices, the published amount for yearly pay. */
export const yearly = (id: Series, year: string): number | null => (id === "salary" ? costs?.full_time_pay?.values : costs?.annual?.[id])?.[year] ?? null;
/** Average of the four quarters. No value when one of them is missing. */
export function yearAverage(id: Series, year: string): number | null {
  const q = [1, 2, 3, 4].map((n) => at(id, `${year}-Q${n}`));
  return q.every((v) => v != null) ? q.reduce((a, v) => a! + v!, 0)! / 4 : null;
}
/** The newest period that all series share: a whole year for yearly pay, a quarter for hourly pay. Never one next to the other. */
export const lastPeriod = (pay: Pay): string => (pay === "annual" ? String(costs?.full_time_pay?.year ?? "") : costs?.period ?? "");
/** Change in percent from the average of a year to `end`, a quarter or a whole later year. Null when the series does not cover both. */
export function changeSince(id: Series, base: string, end = costs?.period ?? ""): number | null {
  if (isYear(end) && base >= end) return null;
  const [now, then] = isYear(end) ? [yearly(id, end), yearly(id, base)] : [at(id, end), yearAverage(id, base)];
  return now == null || then == null ? null : (now / then - 1) * 100;
}
/** The series with the average of the base year at 100, by quarter, or by year when `end` is a year. */
export function line(id: Series, base: string, end = costs?.period ?? ""): Point[] {
  const then = isYear(end) ? yearly(id, base) : yearAverage(id, base);
  if (!costs || then == null) return [];
  const steps = isYear(end) ? [...new Set(costs.periods.map((p) => p.slice(0, 4)))] : costs.periods;
  const all = steps.filter((p) => p <= end).map((p) => [p, isYear(end) ? yearly(id, p) : at(id, p)] as [string, number | null]);
  const first = all.findIndex((o) => o[1] != null);
  return toPoints(all.slice(first).map(([p, v]) => [p, v == null ? null : (v / then) * 100]), false);
}

/** Whole years before the newest period, with both this pay and prices. Without these two there is no comparison to show. */
export const bases = (pay: Pay): string[] => [...new Set(costs?.periods.map((p) => p.slice(0, 4)))].filter((y) => y < lastPeriod(pay).slice(0, 4) && changeSince(PAY[pay].series, y, lastPeriod(pay)) != null && changeSince("prices", y, lastPeriod(pay)) != null);
/** What the page opens with, by the owner's choice. */
export const PAYS = (["annual", "hourly"] as const).filter((p) => bases(p).length);
export const DEFAULT_PAY: Pay = PAYS[0] ?? "hourly";
export const defaultBase = (pay: Pay): string => (bases(pay).includes("2021") ? "2021" : bases(pay)[0]);
/** Offered first, with the reason that the year is a useful start. */
export const KNOWN_BASES = [["2009", "Πριν από την κρίση"], ["2015", "Capital controls"], ["2019", "Πριν από την πανδημία"], ["2021", "Πριν από την πληθωριστική έξαρση"], ["2023", ""]];

/**
 * Change of what pay can buy, in percent: pay divided by the general price index, not the difference of the two changes.
 * Takes unrounded changes over the same period.
 */
export const realChange = (pay: number, prices: number): number => ((1 + pay / 100) / (1 + prices / 100) - 1) * 100;

type Words = [up: string, down: string, same: string];
const way = (v: number) => Math.sign(Number(v.toFixed(1)));
/** "αυξήθηκε κατά " and "3,0%", never "αυξήθηκε κατά −3%". No figure when the change rounds to zero. */
export function moved(v: number, [up, down, same]: Words): [string, string] {
  return way(v) === 0 ? [same, ""] : [way(v) > 0 ? up : down, `${num(Math.abs(v), 1)}%`];
}
/** The opening paragraph in pieces; the pieces at odd places are the figures. Prices are always general inflation. */
export function opening(pay: Pay, base: string, end: string, wage: number, prices: number): string[] {
  const x = PAY[pay], one = (same: string): Words => ["αυξήθηκε κατά ", "μειώθηκε κατά ", same];
  const [w, wn] = moved(wage, one(x.same)), [p, pn] = moved(prices, ["αυξήθηκαν κατά ", "μειώθηκαν κατά ", "παρέμειναν αμετάβλητες"]);
  const [r, rn] = moved(realChange(wage, prices), one("παρέμεινε αμετάβλητη"));
  return [`Από το ${base} έως το ${isYear(end) ? "" : "διάστημα "}${period(end)}, ${x.subject} στην Ελλάδα ${w}`, wn, `, ενώ οι τιμές ${p}`, pn, `. Συνυπολογίζοντας τον πληθωρισμό, η αγοραστική δύναμη ${x.of} ${r}`, rn, "."];
}

/** One yearly share, from its first year. A year that is missing stays a gap. */
export const history = (id: string, geo: "EL" | "EA"): Point[] => toPoints(Object.entries(hardship?.indicators[id]?.values[geo] ?? {}).sort(([a], [b]) => (a < b ? -1 : 1)), false);
export const hardship: Hardship | undefined = summary.hardship;
/** Shares of the population. People living in such households, not households. */
export const HARDSHIPS: { id: string; name: string; note: string }[] = [
  { id: "unexpected_expense", name: "Έκτακτο έξοδο", note: "δεν μπορούν να το καλύψουν με δικά τους χρήματα" },
  { id: "no_holiday", name: "Διακοπές", note: "δεν μπορούν να πληρώσουν μία εβδομάδα τον χρόνο" },
  { id: "utility_arrears", name: "Λογαριασμοί που καθυστέρησαν", note: "ρεύμα, νερό ή θέρμανση, έστω μία φορά σε 12 μήνες" },
  { id: "housing_overburden", name: "Ακριβή στέγη", note: "παίρνει πάνω από το 40% του εισοδήματος" },
];
