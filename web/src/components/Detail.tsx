/** One indicator on its own address: the figure, the large chart, what it means, the facts behind it. */
import { ABOUT } from "../lib/about";
import { info, nextRelease, updatedAt } from "../lib/data";
import { figure, period } from "../lib/format";
import { INDICATORS, slug, type Indicator } from "../lib/indicators";
import { cameFrom, goBack } from "../lib/navigation";
import { ChartPanel } from "./ChartPanel";
import { Delta, headline, RangeStrip } from "./Figures";
import { Tip } from "./Tip";

const FREQUENCY = { Q: "κάθε τρίμηνο", M: "κάθε μήνα", IRREGULAR: "" };
const ADJUSTED: Record<string, string> = { NSA: "Καμία", SA: "Εποχική", CA: "Ημερολογιακή", SCA: "Εποχική και ημερολογιακή" };

export function Detail({ ind }: { ind: Indicator }) {
  const { geo, last, prev, spec } = headline(ind), f = info(ind.id);
  const ea = f?.headline_values.EA, due = nextRelease(ind.id, geo), about = ABOUT[ind.id];
  const related = INDICATORS.filter((i) => i.group === ind.group && i !== ind);
  const charts = cameFrom() === "charts";
  return (
    <div className="wrap detail">
      <a className="back" href={charts ? "#charts" : "#indicators"} onClick={(e) => { if (!e.metaKey && !e.ctrlKey && !e.shiftKey && goBack()) e.preventDefault(); }}>← {charts ? "Διαγράμματα" : "Όλοι οι δείκτες"}</a>
      <h1>{ind.name}</h1>
      {last && (
        <div className="detail-now">
          <div><p className="detail-value">{figure(last.v, spec)}</p><p className="detail-when">{spec.growth ? "ετήσια μεταβολή, " : ""}{period(last.p, true)}</p></div>
          <dl>
            {prev && <div><dt>Προηγούμενη μέτρηση</dt><dd><b>{figure(prev.v, spec)}</b> <span className="muted">{period(prev.p, true)}</span></dd></div>}
            <div><dt>Διαφορά</dt><dd><Delta ind={ind} /></dd></div>
            {geo === "EL" && ea && <div><dt>Ευρωζώνη</dt><dd><b>{figure(ea.value, spec)}</b> <span className="muted">{period(ea.period, true)}</span></dd></div>}
          </dl>
          <RangeStrip ind={ind} />
        </div>
      )}
      <ChartPanel ind={ind} height={440} heading="h2" plain />
      {about && (
        <details className="about">
          <summary><h2>Τι σημαίνει αυτός ο δείκτης;</h2></summary>
          <div><h3>Τι μετράει;</h3><p>{about.what}</p><h3>Γιατί μας ενδιαφέρει;</h3><p>{about.why}</p><h3>Τι πρέπει να προσέξω;</h3><p>{about.watch}</p></div>
        </details>
      )}
      {f && (
        <dl className="sheet">
          <div><dt>Επόμενη δημοσίευση{due && <> <Tip label="Πώς υπολογίζεται η ημερομηνία;" tip="Εκτίμηση από τη συνήθη καθυστέρηση της πηγής, με επτά ημέρες περιθώριο. Δεν είναι ανακοινωμένη ημερομηνία." /></>}</dt>
            <dd>{!due ? "Όταν αλλάξει το επιτόκιο" : due >= updatedAt ? `Εκτίμηση: έως ${period(due, true)}` : "Έχει καθυστερήσει"}{FREQUENCY[f.frequency] && <span className="muted">, {FREQUENCY[f.frequency]}</span>}</dd></div>
          <div><dt>Προσαρμογή δεδομένων</dt><dd>{ind.id === "industrial_production" || ind.id === "retail_sales_volume" ? "Ημερολογιακή στην ετήσια μεταβολή, και εποχική στον δείκτη" : ADJUSTED[f.seasonal_adjustment] ?? f.seasonal_adjustment}</dd></div>
          <div><dt>Τελευταίος έλεγχος δεδομένων</dt><dd>{period(f.retrieved_at.slice(0, 10), true)}</dd></div>
        </dl>
      )}
      {related.length > 0 && <nav className="related" aria-label="Σχετικοί δείκτες"><h2>Σχετικοί δείκτες</h2><p>{related.map((i) => <a key={i.id} href={`#${slug(i.id)}`}>{i.name}</a>)}</p></nav>}
    </div>
  );
}
