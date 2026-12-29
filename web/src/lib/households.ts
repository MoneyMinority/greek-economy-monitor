/** Wages next to prices in Greece, on one base. The pipeline calculates every number; this file only reads them. */
import summary from "virtual:data-summary";
import { toPoints, type Point } from "./data";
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
export const line = (id: Cost | "wages"): Point[] => {
  if (!costs) return [];
  const all = costs.periods.map((p, i) => [p, costs.values[id]?.[i] ?? null] as [string, number | null]).filter(([p]) => p <= costs.period);
  const first = all.findIndex((o) => o[1] != null);
  return first < 0 ? [] : toPoints(all.slice(first), false);
};

export const hardship: Hardship | undefined = summary.hardship;
/** Shares of the population. People living in such households, not households. */
export const HARDSHIPS: { id: string; name: string; note: string }[] = [
  { id: "unexpected_expense", name: "Έκτακτο έξοδο", note: "δεν μπορούν να το καλύψουν με δικά τους χρήματα" },
  { id: "no_holiday", name: "Διακοπές", note: "δεν μπορούν να πληρώσουν μία εβδομάδα τον χρόνο" },
  { id: "utility_arrears", name: "Λογαριασμοί που καθυστέρησαν", note: "ρεύμα, νερό ή θέρμανση, έστω μία φορά σε 12 μήνες" },
  { id: "housing_overburden", name: "Ακριβή στέγη", note: "παίρνει πάνω από το 40% του εισοδήματος" },
];
