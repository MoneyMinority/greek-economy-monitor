/**
 * The recession page: indicators for Greece, ordered by how clearly each one set past recessions apart
 * (research/recession/ranking.py). The page describes and never predicts, so it has no threshold, signal or
 * probability. The pipeline writes every value.
 */
import summary from "virtual:data-summary";
import type { ChartInput, Shade } from "./chart-data";
import { END, info, series, sourceName, toPoints, type Geo, type Point } from "./data";
import { time, type Unit } from "./format";
import { byId, slug, type Indicator } from "./indicators";
import ranking from "./ranking.json";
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

interface Text { id: string; /** Under the name: what the number counts. */ note: string; /** Opens with the chart. */ read: string; /** Which end is bad. */ worst: "min" | "max" }
interface Own extends Text { name: string; unit: Unit; growth?: boolean }

const TEXTS: (Text | Own)[] = [
  { id: "real_gdp", note: "σε σταθερές τιμές, σε σχέση με πέρυσι", worst: "min", read: "Μετράει το μέγεθος όλης της οικονομίας. Μπαίνει πρώτο γιατί από αυτό υπολογίζουμε τις υφέσεις. Βγαίνει όμως αργά, κάθε τρίμηνο, και αναθεωρείται." },
  { id: "financial_stress", name: "Πίεση στις αγορές", unit: "index", worst: "max", note: "δείκτης της ΕΚΤ για την Ελλάδα, από 0 έως 1",
    read: "Μετράει την αναταραχή σε μετοχές, ομόλογα και συνάλλαγμα. Στην Ελλάδα ανέβηκε πολύ στην κρίση χρέους, το 2015 και στην πανδημία." },
  { id: "employment", note: "απασχολούμενοι, σε σχέση με πέρυσι", worst: "min", read: "Δείχνει αν οι εργαζόμενοι γίνονται περισσότεροι ή λιγότεροι." },
  { id: "profits", name: "Κέρδη επιχειρήσεων", unit: "percent", growth: true, worst: "min", note: "πριν από τόκους, φόρους και αποσβέσεις, σε σχέση με πέρυσι",
    read: "Είναι το λειτουργικό πλεόνασμα των εταιρειών, εκτός από τις τράπεζες και τις ασφαλιστικές. Ο πληθωρισμός δεν έχει αφαιρεθεί." },
  { id: "economic_sentiment", note: "μακροχρόνιος μέσος όρος 100", worst: "min", read: "Συνοψίζει τι λένε οι ελληνικές επιχειρήσεις και οι καταναλωτές. Βγαίνει κάθε μήνα, από τα πρώτα στοιχεία που έχουμε." },
  { id: "lending_standards", name: "Πόσο δύσκολα δανείζουν οι τράπεζες", unit: "percent", growth: true, worst: "max", note: "τράπεζες που έγιναν αυστηρότερες μείον όσες χαλάρωσαν",
    read: "Αφορά δάνεια σε επιχειρήσεις. Πάνω από το μηδέν, περισσότερες τράπεζες έγιναν αυστηρότερες. Στην έρευνα απαντούν λίγες ελληνικές τράπεζες, οπότε η τιμή αλλάζει απότομα." },
  { id: "building_permits", note: "νέες κατοικίες, μέσος όρος 3 μηνών σε σχέση με πέρυσι", worst: "min", read: "Σήμερα βγαίνουν πολύ λιγότερες άδειες από το 2007, οπότε μικρές αλλαγές δίνουν μεγάλα ποσοστά." },
  { id: "retail_sales_volume", note: "χωρίς τον πληθωρισμό, σε σχέση με πέρυσι", worst: "min", read: "Δείχνει αν αγοράζουμε περισσότερα ή λιγότερα προϊόντα." },
  { id: "industrial_production", note: "όγκος, σε σχέση με πέρυσι", worst: "min", read: "Δείχνει πόσο παράγει η βιομηχανία. Αλλάζει πολύ από μήνα σε μήνα." },
  { id: "bond_spread", note: "ελληνικό 10ετές μείον γερμανικό", worst: "max", read: "Δείχνει πόσο πρόσθετο ρίσκο βλέπουν οι επενδυτές στην Ελλάδα. Ήταν στο κέντρο της κρίσης χρέους." },
  { id: "unemployment_rise", name: "Άνοδος της ανεργίας", unit: "pp", growth: true, worst: "max", note: "πάνω από το χαμηλότερο σημείο του προηγούμενου έτους",
    read: "Συγκρίνει την ανεργία με το πρόσφατο χαμηλό της, με μέσους όρους τριών μηνών. Στις ΗΠΑ το +0,5 θεωρείται σήμα ύφεσης, αλλά στην Ελλάδα έδωσε λάθος συναγερμό το 2023 και το 2024." },
  { id: "real_income", note: "ανά κάτοικο, σε σχέση με πέρυσι", worst: "min", read: "Είναι όσα μένουν στα νοικοκυριά μετά τους φόρους, χωρίς τον πληθωρισμό. Περιλαμβάνει και συντάξεις και επιδόματα." },
  { id: "tourism_nights", note: "μέσος όρος 3 μηνών σε σχέση με πέρυσι", worst: "min", read: "Ο τουρισμός έχει μεγάλο βάρος στην Ελλάδα, όμως δεν ακολουθεί πάντα την υπόλοιπη οικονομία. Μετράμε νύχτες και όχι έσοδα. Για την άνοιξη του 2020 λείπουν στοιχεία." },
  { id: "credit_growth", name: "Τραπεζικά δάνεια", unit: "percent", growth: true, worst: "min", note: "δάνεια στον ιδιωτικό τομέα, σε σχέση με πέρυσι",
    read: "Δείχνει αν τα δάνεια σε επιχειρήσεις και νοικοκυριά αυξάνονται ή μειώνονται. Στην κρίση χρέους άρχισαν να μειώνονται αργά, ενώ η ύφεση είχε ήδη προχωρήσει." },
  { id: "consumer_confidence", note: "θετικές μείον αρνητικές απαντήσεις", worst: "min", read: "Στην Ελλάδα είναι σχεδόν πάντα κάτω από το μηδέν, και στα καλά χρόνια. Μετράει περισσότερο η πορεία παρά το πρόσημο." },
];

export interface Row extends Text { name: string; ind: Indicator; geo: Geo; pts: Point[]; last: { p: string; v: number }; source: { label: string; url: string }; computed: boolean; /** Its own page, when it is one of the site's indicators. */ page?: string; rank: number; /** Of 100 pairs of a recession month and a calm month, how often the recession month was worse. Not for GDP, which dates them. */ score?: number }
type Found = Omit<Row, "rank" | "score">;

function own(t: Own): Found | undefined {
  const m = monitor?.indicators[t.id];
  if (!m) return;
  const ind: Indicator = { id: t.id, name: t.name, short: t.name, title: t.name, group: "recession", polarity: "neutral", change: "pp", axis: "zero", aliases: "",
    views: [{ view: "original", label: t.name, unit: t.unit, decimals: m.decimals, note: t.note, growth: t.growth }] };
  return { ...t, ind, geo: "EL", pts: toPoints(m.series, false), last: { p: m.period, v: m.value }, source: { label: m.source.label_el, url: m.source.url }, computed: m.computed };
}
function listed(t: Text): Found | undefined {
  const f = info(t.id), h = f?.headline_values.EL, ind = byId(t.id);
  if (!f || !h) return;
  return { ...t, name: ind.name, ind, geo: "EL", pts: series(t.id, "EL", ind.views[0].view), last: { p: h.period, v: h.value }, source: { label: sourceName(f), url: f.source_url }, computed: ind.views[0].view !== "original" || Boolean(f.computed), page: `#${slug(t.id)}` };
}
const SCORE: Record<string, number> = ranking.score;
/** A series that the pipeline does not have is left out, never replaced. */
export const ROWS: Row[] = ranking.order.flatMap((id) => { const t = TEXTS.find((x) => x.id === id), row = t && ("unit" in t ? own(t) : listed(t)); return row ? [{ ...row, score: SCORE[id] }] : []; }).map((r, i) => ({ ...r, rank: i + 1 }));
const third = Math.ceil(ROWS.length / 3);
/** Three equal parts of the list, only to make it easier to read. */
export const PARTS = ["Οι πιο σημαντικοί", "Σημαντικοί", "Λιγότερο σημαντικοί"].map((name, i) => ({ name, rows: ROWS.slice(i * third, (i + 1) * third) })).filter((p) => p.rows.length);
export const SCORED_FROM = ranking.from;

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
