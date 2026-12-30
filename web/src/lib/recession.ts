/**
 * The recession page: indicators for Greece in three groups by kind. The page describes and never predicts, so it has no threshold, signal or
 * probability. The pipeline writes every value.
 */
import summary from "virtual:data-summary";
import type { ChartInput, Shade } from "./chart-data";
import { END, info, series, sourceName, toPoints, type Geo, type Point } from "./data";
import { time, type Unit } from "./format";
import { byId, slug, type Indicator } from "./indicators";
import type { Monitor } from "./types";

export const monitor: Monitor | undefined = summary.monitor;
export const YEARS = 20;
export const START = END - YEARS * 365.25 * 864e5;

/** First day after a quarter. */
const after = (q: string) => { const d = new Date(time(q)); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 3, 1); };
/** `to` is the end of the data while GDP has not turned up again. */
export const RECESSIONS: Shade[] = (monitor?.recessions ?? []).map((r) => {
  const a = r.from.slice(0, 4), b = r.to?.slice(0, 4);
  return { from: time(r.from), to: r.to ? after(r.to) : END, name: !b ? `από το ${a}` : a === b ? a : `${a} έως ${b}` };
});
export const shown = RECESSIONS.filter((r) => r.from > START);

/** For reading only. Neither the groups nor the order inside them say how well an indicator warned of a recession. */
export const RISK_GROUPS = [
  { id: "leading", name: "Πρόδρομες ενδείξεις" },
  { id: "real", name: "Πραγματική οικονομία" },
  { id: "financial", name: "Χρηματοπιστωτικές συνθήκες" },
] as const;
interface Text { id: string; group: (typeof RISK_GROUPS)[number]["id"]; /** Under the name: what the number counts. */ note: string; /** Opens with the chart. */ read: string; /** Which end is bad. */ worst: "min" | "max" }
interface Own extends Text { name: string; unit: Unit; growth?: boolean }

const TEXTS: (Text | Own)[] = [
  { id: "building_permits", group: "leading", note: "νέες κατοικίες, μέσος όρος 3 μηνών σε σχέση με πέρυσι", worst: "min", read: "Σήμερα βγαίνουν πολύ λιγότερες άδειες από το 2007, οπότε μικρές αλλαγές δίνουν μεγάλα ποσοστά." },
  { id: "economic_sentiment", group: "leading", note: "μακροχρόνιος μέσος όρος 100", worst: "min", read: "Συνοψίζει τι λένε οι ελληνικές επιχειρήσεις και οι καταναλωτές. Βγαίνει κάθε μήνα, από τα πρώτα στοιχεία που έχουμε." },
  { id: "consumer_confidence", group: "leading", note: "θετικές μείον αρνητικές απαντήσεις", worst: "min", read: "Στην Ελλάδα είναι σχεδόν πάντα κάτω από το μηδέν, και στα καλά χρόνια. Μετράει περισσότερο η πορεία παρά το πρόσημο." },
  { id: "real_gdp", group: "real", note: "σε σταθερές τιμές, σε σχέση με πέρυσι", worst: "min", read: "Μετράει το μέγεθος όλης της οικονομίας. Από αυτό υπολογίζουμε και τις υφέσεις που φαίνονται με γκρι. Βγαίνει κάθε τρίμηνο και αναθεωρείται." },
  { id: "employment", group: "real", note: "απασχολούμενοι, σε σχέση με πέρυσι", worst: "min", read: "Δείχνει αν οι εργαζόμενοι γίνονται περισσότεροι ή λιγότεροι." },
  { id: "unemployment_rise", group: "real", name: "Ανεργία σε σχέση με το χαμηλό 12μήνου", unit: "pp", growth: true, worst: "max", note: "μέσος όρος 3 μηνών μείον τον χαμηλότερο των 12 προηγούμενων μηνών",
    read: "Παίρνουμε τον μέσο όρο της ανεργίας σε τρεις μήνες και αφαιρούμε τον χαμηλότερο τέτοιο μέσο όρο των 12 προηγούμενων μηνών. Αν ο αριθμός είναι αρνητικός, η ανεργία έπεσε κάτω από εκείνο το χαμηλό. Στις ΗΠΑ το +0,5 θεωρείται σήμα ύφεσης, αλλά στην Ελλάδα έδωσε λάθος συναγερμό το 2023 και το 2024." },
  { id: "real_income", group: "real", note: "ανά κάτοικο, σε σχέση με πέρυσι", worst: "min", read: "Είναι όσα μένουν στα νοικοκυριά μετά τους φόρους, χωρίς τον πληθωρισμό. Περιλαμβάνει και συντάξεις και επιδόματα." },
  { id: "retail_sales_volume", group: "real", note: "χωρίς τον πληθωρισμό, σε σχέση με πέρυσι", worst: "min", read: "Δείχνει αν αγοράζουμε περισσότερα ή λιγότερα προϊόντα." },
  { id: "industrial_production", group: "real", note: "όγκος, σε σχέση με πέρυσι", worst: "min", read: "Δείχνει πόσο παράγει η βιομηχανία. Αλλάζει πολύ από μήνα σε μήνα." },
  { id: "profits", group: "real", name: "Κέρδη επιχειρήσεων", unit: "percent", growth: true, worst: "min", note: "πριν από τόκους, φόρους και αποσβέσεις, σε σχέση με πέρυσι",
    read: "Είναι το λειτουργικό πλεόνασμα των εταιρειών, εκτός από τις τράπεζες και τις ασφαλιστικές. Ο πληθωρισμός δεν έχει αφαιρεθεί." },
  { id: "credit_growth", group: "financial", name: "Τραπεζικά δάνεια", unit: "percent", growth: true, worst: "min", note: "δάνεια στον ιδιωτικό τομέα, σε σχέση με πέρυσι",
    read: "Δείχνει αν τα δάνεια σε επιχειρήσεις και νοικοκυριά αυξάνονται ή μειώνονται. Στην κρίση χρέους άρχισαν να μειώνονται αργά, ενώ η ύφεση είχε ήδη προχωρήσει." },
  { id: "lending_standards", group: "financial", name: "Πόσο δύσκολα δανείζουν οι τράπεζες", unit: "percent", growth: true, worst: "max", note: "τράπεζες που έγιναν αυστηρότερες μείον όσες χαλάρωσαν",
    read: "Αφορά δάνεια σε επιχειρήσεις. Πάνω από το μηδέν, περισσότερες τράπεζες έγιναν αυστηρότερες. Στην έρευνα απαντούν λίγες ελληνικές τράπεζες, οπότε η τιμή αλλάζει απότομα." },
  { id: "financial_stress", group: "financial", name: "Πίεση στις αγορές", unit: "index", worst: "max", note: "δείκτης της ΕΚΤ για την Ελλάδα, από 0 έως 1",
    read: "Μετράει την αναταραχή σε μετοχές, ομόλογα και συνάλλαγμα. Στην Ελλάδα ανέβηκε πολύ στην κρίση χρέους, το 2015 και στην πανδημία." },
  { id: "bond_spread", group: "financial", note: "ελληνικό 10ετές μείον γερμανικό", worst: "max", read: "Δείχνει πόσο πρόσθετο ρίσκο βλέπουν οι επενδυτές στην Ελλάδα. Ήταν στο κέντρο της κρίσης χρέους." },
];

export interface Row extends Text { name: string; ind: Indicator; geo: Geo; pts: Point[]; last: { p: string; v: number }; source: { label: string; url: string }; computed: boolean; /** Address of its own page, when it is one of the site's indicators. */ page?: string }

function own(t: Own): Row | undefined {
  const m = monitor?.indicators[t.id];
  if (!m) return;
  const ind: Indicator = { id: t.id, name: t.name, short: t.name, title: t.name, group: "recession", polarity: "neutral", change: "pp", axis: "zero", aliases: "",
    views: [{ view: "original", label: t.name, unit: t.unit, decimals: m.decimals, note: t.note, growth: t.growth }] };
  return { ...t, ind, geo: "EL", pts: toPoints(m.series, false), last: { p: m.period, v: m.value }, source: { label: m.source.label_el, url: m.source.url }, computed: m.computed };
}
function listed(t: Text): Row | undefined {
  const f = info(t.id), h = f?.headline_values.EL, ind = byId(t.id);
  if (!f || !h) return;
  return { ...t, name: ind.name, ind, geo: "EL", pts: series(t.id, "EL", ind.views[0].view), last: { p: h.period, v: h.value }, source: { label: sourceName(f), url: f.source_url }, computed: ind.views[0].view !== "original" || Boolean(f.computed), page: slug(t.id) };
}
/** A series that the pipeline does not have is left out, never replaced. */
export const ROWS: Row[] = TEXTS.flatMap((t) => ("unit" in t ? own(t) : listed(t)) ?? []);

export const recent = (r: Row) => r.pts.filter((p) => p.t >= START);
export const chartOf = (r: Row): ChartInput => ({ ind: r.ind, spec: r.ind.views[0], geos: [r.geo], years: YEARS, shades: shown, lines: [{ geo: r.geo, name: "Ελλάδα", pts: recent(r) }] });

export interface Episode { name: string; start: Point; worst: Point }
/** The first and the worst value inside every recession on the chart. Read from the series, never typed in. A recession that began before the series is left out. */
export function episodes(r: Row): Episode[] {
  return shown.flatMap(({ name, from, to }) => {
    const w = r.pts.filter((p) => p.v != null && p.t >= from && p.t < to);
    return w.length && w[0].t - from < 93 * 864e5 ? [{ name, start: w[0], worst: w.reduce((a, b) => ((r.worst === "min" ? b.v! < a.v! : b.v! > a.v!) ? b : a)) }] : [];
  });
}
