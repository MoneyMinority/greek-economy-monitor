/**
 * The recession page: Greek counterparts of the indicators watched in the United States. The page describes and
 * never predicts, so it has no threshold, score or colour (see research/recession). The pipeline writes every number.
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

interface Text { id: string; /** Under the name: what the number counts. */ note: string; /** Opens with the chart. */ read: string; /** Which end is bad. Left out where a recession has no typical direction. */ worst?: "min" | "max" }
interface Own extends Text { name: string; unit: Unit; growth?: boolean; free?: boolean; geo?: Geo }

const GROUPS: { id: string; name: string; rows: (Text | Own)[] }[] = [
  { id: "money", name: "Επιτόκια, αγορές και τράπεζες", rows: [
    { id: "euro_yield_curve", name: "Καμπύλη επιτοκίων Ευρωζώνης", unit: "pp", growth: true, geo: "EA", note: "επιτόκιο 10 ετών μείον 3 μηνών",
      read: "Στις ΗΠΑ έχει πέσει κάτω από το μηδέν πριν από πολλές υφέσεις. Εδώ δείχνουμε τα πιο ασφαλή κρατικά ομόλογα της Ευρωζώνης, γιατί το ελληνικό 10ετές δείχνει κυρίως τον φόβο χρεοκοπίας, όπως και το spread. Το 2023 και το 2024 έμεινε κάτω από το μηδέν, χωρίς να ακολουθήσει ύφεση στην Ελλάδα." },
    { id: "bond_spread", note: "ελληνικό 10ετές μείον γερμανικό", worst: "max", read: "Δείχνει πόσο πρόσθετο ρίσκο βλέπουν οι επενδυτές στην Ελλάδα." },
    { id: "financial_stress", name: "Πίεση στις αγορές", unit: "index", worst: "max", note: "δείκτης της ΕΚΤ για την Ελλάδα, από 0 έως 1",
      read: "Μετράει την αναταραχή σε μετοχές, ομόλογα και συνάλλαγμα. Όσο πιο κοντά στο 1, τόσο μεγαλύτερη η πίεση." },
    { id: "lending_standards", name: "Πόσο δύσκολα δανείζουν οι τράπεζες", unit: "percent", growth: true, worst: "max", note: "τράπεζες που έγιναν αυστηρότερες μείον όσες χαλάρωσαν",
      read: "Αφορά δάνεια σε επιχειρήσεις. Πάνω από το μηδέν, περισσότερες τράπεζες έγιναν αυστηρότερες. Στην έρευνα απαντούν λίγες ελληνικές τράπεζες, οπότε η τιμή αλλάζει απότομα." },
    { id: "credit_growth", name: "Τραπεζικά δάνεια", unit: "percent", growth: true, worst: "min", note: "δάνεια στον ιδιωτικό τομέα, σε σχέση με πέρυσι",
      read: "Δείχνει αν τα δάνεια σε επιχειρήσεις και νοικοκυριά αυξάνονται ή μειώνονται." },
    { id: "policy_rate_2y", name: "Επιτόκιο ΕΚΤ", unit: "pp", growth: true, geo: "EA", note: "κοινό για την Ευρωζώνη, πόσο άλλαξε σε δύο χρόνια",
      read: "Στις ΗΠΑ παρακολουθούν αν το επιτόκιο ανέβηκε γρήγορα. Εδώ το ορίζει η ΕΚΤ για όλη την Ευρωζώνη και όχι για την Ελλάδα μόνο." },
  ] },
  { id: "work", name: "Εργασία", rows: [
    { id: "unemployment_rise", name: "Άνοδος της ανεργίας", unit: "pp", growth: true, worst: "max", note: "πάνω από το χαμηλότερο σημείο του προηγούμενου έτους",
      read: "Είναι ο υπολογισμός του αμερικανικού «κανόνα Sahm», με μέσους όρους τριών μηνών. Το αμερικανικό όριο του 0,5 έχει δώσει λάθος συναγερμούς στην Ελλάδα, όπως το 2023 και το 2024, οπότε δεν το χρησιμοποιούμε." },
    { id: "employment", note: "απασχολούμενοι, σε σχέση με πέρυσι", worst: "min", read: "Δείχνει αν οι εργαζόμενοι γίνονται περισσότεροι ή λιγότεροι." },
    { id: "factory_hours", name: "Ώρες εργασίας στη βιομηχανία", unit: "index", free: true, worst: "min", note: "μέσες ώρες την εβδομάδα στη μεταποίηση",
      read: "Οι επιχειρήσεις συχνά κόβουν ώρες πριν κόψουν θέσεις. Τα στοιχεία αρχίζουν το 2008 και δεν έχουν εποχική διόρθωση, οπότε σύγκρινε ίδιες εποχές." },
  ] },
  { id: "activity", name: "Παραγωγή, εισόδημα και κατανάλωση", rows: [
    { id: "real_gdp", note: "σε σταθερές τιμές, σε σχέση με πέρυσι", worst: "min", read: "Από το ΑΕΠ υπολογίζουμε και τις υφέσεις που φαίνονται με γκρι." },
    { id: "industrial_production", note: "όγκος, σε σχέση με πέρυσι", worst: "min", read: "Δείχνει πόσο παράγει η βιομηχανία. Αλλάζει πολύ από μήνα σε μήνα." },
    { id: "retail_sales_volume", note: "χωρίς τον πληθωρισμό, σε σχέση με πέρυσι", worst: "min", read: "Δείχνει αν αγοράζουμε περισσότερα ή λιγότερα προϊόντα." },
    { id: "real_income", note: "ανά κάτοικο, σε σχέση με πέρυσι", worst: "min", read: "Ο αμερικανικός δείκτης αφήνει έξω τις συντάξεις και τα επιδόματα. Ο ελληνικός τα περιλαμβάνει, οπότε δεν είναι ακριβώς ίδιοι." },
    { id: "profits", name: "Κέρδη επιχειρήσεων", unit: "percent", growth: true, worst: "min", note: "πριν από τόκους, φόρους και αποσβέσεις, σε σχέση με πέρυσι",
      read: "Είναι το λειτουργικό πλεόνασμα των εταιρειών, εκτός από τις τράπεζες και τις ασφαλιστικές. Ο πληθωρισμός δεν έχει αφαιρεθεί." },
    { id: "building_permits", note: "νέες κατοικίες, μέσος όρος 3 μηνών σε σχέση με πέρυσι", worst: "min", read: "Σήμερα βγαίνουν λίγες άδειες σε σχέση με το 2007, οπότε μικρές αλλαγές δίνουν μεγάλα ποσοστά." },
  ] },
  { id: "mood", name: "Κλίμα", rows: [
    { id: "economic_sentiment", note: "μακροχρόνιος μέσος όρος 100", worst: "min", read: "Συνοψίζει τι λένε επιχειρήσεις και καταναλωτές. Στην έρευνά μας ήταν από τους δείκτες που έδειχναν πιο καθαρά μια ύφεση ενώ αυτή συνέβαινε." },
    { id: "consumer_confidence", note: "θετικές μείον αρνητικές απαντήσεις", worst: "min", read: "Στην Ελλάδα είναι σχεδόν πάντα κάτω από το μηδέν, οπότε μετράει περισσότερο η πορεία παρά το πρόσημο." },
  ] },
];

export interface Row extends Text { name: string; ind: Indicator; geo: Geo; pts: Point[]; last: { p: string; v: number }; source: { label: string; url: string }; computed: boolean; /** Its own page, when it is one of the site's indicators. */ page?: string }

function own(t: Own): Row | undefined {
  const m = monitor?.indicators[t.id];
  if (!m) return;
  const ind: Indicator = { id: t.id, name: t.name, short: t.name, title: t.name, group: "recession", polarity: "neutral", change: "pp", axis: t.free ? "free" : "zero", aliases: "",
    views: [{ view: "original", label: t.name, unit: t.unit, decimals: m.decimals, note: t.note, growth: t.growth }] };
  return { ...t, ind, geo: t.geo ?? "EL", pts: toPoints(m.series, false), last: { p: m.period, v: m.value }, source: { label: m.source.label_el, url: m.source.url }, computed: m.computed };
}
function listed(t: Text): Row | undefined {
  const f = info(t.id), h = f?.headline_values.EL, ind = byId(t.id);
  if (!f || !h) return;
  return { ...t, name: ind.name, ind, geo: "EL", pts: series(t.id, "EL", ind.views[0].view), last: { p: h.period, v: h.value }, source: { label: sourceName(f), url: f.source_url }, computed: ind.views[0].view !== "original" || Boolean(f.computed), page: `#${slug(t.id)}` };
}
/** A series that the pipeline does not have is left out, never replaced. */
export const RISK = GROUPS.map((g) => ({ id: g.id, name: g.name, rows: g.rows.flatMap((t) => ("unit" in t ? own(t) : listed(t)) ?? []) })).filter((g) => g.rows.length);
export const count = RISK.reduce((n, g) => n + g.rows.length, 0);

export const recent = (r: Row) => r.pts.filter((p) => p.t >= START);
export const chartOf = (r: Row): ChartInput => ({ ind: r.ind, spec: r.ind.views[0], geos: [r.geo], years: YEARS, shades: shown, lines: [{ geo: r.geo, name: r.geo === "EA" ? "Ευρωζώνη" : "Ελλάδα", pts: recent(r) }] });

export interface Episode { name: string; start: Point; worst: Point }
/** The first and the worst value inside every recession on the chart. Read from the series, never typed in. A recession that began before the series is left out. */
export function episodes(r: Row): Episode[] {
  if (!r.worst) return [];
  return shown.flatMap(({ name, from, to }) => {
    const w = r.pts.filter((p) => p.v != null && p.t >= from && p.t < to);
    return w.length && w[0].t - from < 93 * 864e5 ? [{ name, start: w[0], worst: w.reduce((a, b) => ((r.worst === "min" ? b.v! < a.v! : b.v! > a.v!) ? b : a)) }] : [];
  });
}
