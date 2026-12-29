/** Where the economy is: four figures next to past recessions. Describes, never predicts (see research/recession). */
import { series } from "../lib/data";
import { figure, num, when } from "../lib/format";
import { byId, type Indicator } from "../lib/indicators";
import { episodes, shown, YEARS } from "../lib/recessions";
import { Tile } from "./Charts";
import { headline } from "./Figures";

export const NOW_NAME = "Πού βρισκόμαστε";
const FOUR = ["real_gdp", "economic_sentiment", "industrial_production", "retail_sales_volume"];
/** What Eurostat published on 5 March 2009 for Greece, news release 28/2009. History, so it is written here. */
const RELEASE = { url: "https://nens.it/sites/default/files/EUROSTAT.2-05032009-EN-AP.pdf", yoy: { "2008-Q1": 3.1, "2008-Q2": 3.5, "2008-Q3": 2.9, "2008-Q4": 2.6 } as Record<string, number> };
const MONTHS: Record<string, string> = { "2008-Q1": "Ιαν έως Μαρ", "2008-Q2": "Απρ έως Ιουν", "2008-Q3": "Ιουλ έως Σεπ", "2008-Q4": "Οκτ έως Δεκ" };

/** Directions only, written by rule from the latest values. No judgement about what comes next. */
export function today(): string {
  const name: Record<string, string> = { real_gdp: "ΑΕΠ", industrial_production: "βιομηχανική παραγωγή", retail_sales_volume: "λιανικές πωλήσεις" };
  const rate = Object.keys(name).flatMap((id) => { const { last, spec } = headline(byId(id)); return last?.v == null ? [] : [{ id, v: Number(last.v.toFixed(spec.decimals)) }]; });
  const list = (label: string, test: (v: number) => boolean) => { const x = rate.filter((r) => test(r.v)).map((r) => name[r.id]); return x.length ? [`${label} ${x.join(", ")}.`] : []; };
  const mood = headline(byId("economic_sentiment")).last?.v, m = mood == null ? null : Number(mood.toFixed(1));
  return [
    ...list("Πάνω από πέρυσι:", (v) => v > 0), ...list("Κάτω από πέρυσι:", (v) => v < 0), ...list("Όσο και πέρυσι:", (v) => v === 0),
    ...(m == null ? [] : [`Το οικονομικό κλίμα είναι ${m > 100 ? "πάνω από τον" : m < 100 ? "κάτω από τον" : "στον"} μακροχρόνιο μέσο όρο του.`]),
  ].join(" ");
}

function Past({ ind }: { ind: Indicator }) {
  const rows = episodes(ind), spec = ind.views[0];
  if (!rows.length) return null;
  return (
    <table className="past">
      <caption className="sr-only">{ind.name} στις υφέσεις</caption>
      <thead><tr><th scope="col">Ύφεση</th><th scope="col">Όταν άρχισε</th><th scope="col">Χαμηλότερο σημείο</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.name}><th scope="row">{r.name}</th><td>{figure(r.start.v, spec)}</td><td>{figure(r.low.v, spec)}</td></tr>)}</tbody>
    </table>
  );
}

export function Now() {
  const gdp = series("real_gdp", "EL", "yoy_pct"), quarters = Object.keys(RELEASE.yoy);
  const now = (q: string) => gdp.find((p) => p.p === q)?.v;
  return (
    <div className="wrap charts now">
      <h1>{NOW_NAME}</h1>
      <p className="now-today">{today()}</p>
      <p className="lede">Τέσσερα βασικά μεγέθη δίπλα στις υφέσεις των τελευταίων {YEARS} χρόνων. Δείχνουν το παρόν και δεν προβλέπουν το μέλλον.</p>
      <p className="keys now-keys"><span><i className="key key-EL" />Ελλάδα</span><span><i className="key key-shade" />Ύφεση, δικός μας υπολογισμός</span></p>
      <div className="eco-grid">{FOUR.map((id) => <Tile key={id} ind={byId(id)} years={YEARS} geos={["EL"]} shades={shown}><Past ind={byId(id)} /></Tile>)}</div>

      <section className="why" aria-labelledby="now-why">
        <h2 id="now-why">Γιατί δεν δίνουμε πιθανότητα ύφεσης;</h2>
        <p>Δοκιμάσαμε 13 δείκτες στις παλιές ελληνικές υφέσεις, και τους περισσότερους και σε άλλες 25 χώρες της ΕΕ. Κανένας δεν προειδοποίησε αξιόπιστα για την Ελλάδα έναν χρόνο πριν.</p>
        <p>Ούτε η αρχή μιας ύφεσης φαίνεται αμέσως. Τον Μάρτιο του 2009 τα επίσημα στοιχεία έδειχναν ανάπτυξη σε όλο το 2008. Αργότερα αναθεωρήθηκαν.</p>
        <table className="past why-table">
          <caption>ΑΕΠ το 2008, σε σχέση με πέρυσι</caption>
          <thead><tr><td />{quarters.map((q) => <th key={q} scope="col">{MONTHS[q]}</th>)}</tr></thead>
          <tbody>
            <tr><th scope="row"><a href={RELEASE.url} target="_blank" rel="noreferrer">Όπως δημοσιεύτηκε τον Μάρτιο του 2009</a></th>{quarters.map((q) => <td key={q}>+{num(RELEASE.yoy[q], 1)}%</td>)}</tr>
            <tr><th scope="row">Με τα σημερινά στοιχεία</th>{quarters.map((q) => <td key={q}>{figure(now(q), byId("real_gdp").views[0])}</td>)}</tr>
          </tbody>
        </table>
      </section>
      <details className="about">
        <summary><h2>Πώς ορίζουμε την ύφεση;</h2></summary>
        <div>
          <h3>Οι ημερομηνίες</h3><p>Η Ελλάδα δεν έχει επίσημο ημερολόγιο υφέσεων. Τις υπολογίζουμε από το τριμηνιαίο ΑΕΠ με τον κανόνα Harding-Pagan, που βρίσκει πότε το ΑΕΠ έφτασε στο υψηλότερο και στο χαμηλότερο σημείο του.</p>
          <h3>Τι αλλάζει</h3><p>Όταν αναθεωρείται το ΑΕΠ, μπορεί να αλλάξουν και οι ημερομηνίες. Η πτώση του 2014 έως 2016 ήταν μικρή, οπότε είναι η πιο αβέβαιη.</p>
          <h3>Τι να προσέξω</h3><p>Οι δύο μεγάλες υφέσεις άρχισαν ενώ το οικονομικό κλίμα ήταν καλό. Καλοί αριθμοί σήμερα δεν σημαίνουν ότι δεν μπορεί να έρθει ύφεση.</p>
        </div>
      </details>
      <p className="now-source">Πηγή: Eurostat, τελευταία τριμηνιαία στοιχεία {when(headline(byId("real_gdp")).last?.p ?? "", byId("real_gdp").views[0], true)}. Υπολογισμοί MoneyMinority.</p>
    </div>
  );
}
