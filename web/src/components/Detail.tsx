/** One indicator on its own address: the figure, the large chart, what it means, the facts behind it. */
import { Band } from "./Band";
import { ABOUT } from "../lib/about";
import { geoName } from "../lib/countries";
import { info, nextRelease, updatedAt } from "../lib/data";
import { figure, period, when } from "../lib/format";
import { byId, INDICATORS, slug, type Indicator } from "../lib/indicators";
import { cameFrom, goBack, href } from "../lib/navigation";
import { CHARTS_NAME } from "./Charts";
import { ChartPanel } from "./ChartPanel";
import { Delta, headline } from "./Figures";
import { SHOW_RECESSION } from "../lib/features";
import { RISK_NAME } from "./Risk";
import { Tip } from "./Tip";

const FREQUENCY = { A: "κάθε χρόνο", Q: "κάθε τρίμηνο", M: "κάθε μήνα", IRREGULAR: "" };
const ADJUSTED: Record<string, string> = { NSA: "Καμία", SA: "Εποχική", CA: "Ημερολογιακή", SCA: "Εποχική και ημερολογιακή" };

export function Detail({ ind }: { ind: Indicator }) {
  const { geo, last, spec } = headline(ind), f = info(ind.id);
  const ea = f?.headline_values.EA, due = nextRelease(ind.id, geo), about = ABOUT[ind.id];
  const related = ind.related ? ind.related.map(byId) : INDICATORS.filter((i) => i.group === ind.group && i !== ind);
  // Tourism has no euro area total, only one for the whole EU.
  const eu = !ea && f?.comparison?.values.EU27;
  const from = cameFrom(), [back, name] = from === "charts" ? [href("charts"), CHARTS_NAME] : from === "households" ? [href("households"), "Νοικοκυριά"] : SHOW_RECESSION && from === "recession" ? [href("recession"), RISK_NAME] : from === "overview" ? [href(""), "Επισκόπηση"] : [href("charts"), CHARTS_NAME];
  return (
    <>
    <Band>
      <a className="back" href={back} onClick={(e) => { if (!e.metaKey && !e.ctrlKey && !e.shiftKey && goBack()) e.preventDefault(); }}>← {name}</a>
      <h1>{ind.name}</h1>
      {last && (
        <div className="detail-now">
          <div><p className="detail-value">{figure(last.v, spec)}</p><p className="detail-when">{spec.growth ? "σε σχέση με πέρυσι, " : ""}{when(last.p, spec)}</p></div>
          <dl>
            <div><dt>Διαφορά</dt><dd><Delta ind={ind} /></dd></div>
            {geo === "EL" && ea && <div><dt>Ευρωζώνη</dt><dd><b>{figure(ea.value, spec)}</b> <span className="muted">{when(ea.period, spec)}</span></dd></div>}
            {f?.comparison && typeof eu === "number" && <div><dt>{geoName("EU27")}</dt><dd><b>{figure(eu, spec)}</b> <span className="muted">{when(f.comparison.period, spec)}</span></dd></div>}
          </dl>
        </div>
      )}
    </Band>
    <div className="wrap detail">
      <ChartPanel ind={ind} height={440} heading="h2" plain />
      {about && (
        <details className="about">
          <summary><h2>Τι σημαίνει αυτός ο δείκτης;</h2></summary>
          <div><h3>Τι μετράει;</h3><p>{about.what}</p><h3>Γιατί μας ενδιαφέρει;</h3><p>{about.why}</p><h3>Τι πρέπει να προσέξω;</h3><p>{about.watch}</p></div>
        {f && (
          <dl className="sheet">
            <div><dt>Επόμενη δημοσίευση{due && <> <Tip label="Πώς υπολογίζεται η ημερομηνία;" tip="Εκτίμηση από τη συνήθη καθυστέρηση της πηγής, με επτά ημέρες περιθώριο. Δεν είναι ανακοινωμένη ημερομηνία." /></>}</dt>
              <dd>{!due ? "Όταν αλλάξει το επιτόκιο" : due >= updatedAt ? `Εκτίμηση: έως ${period(due)}` : "Έχει καθυστερήσει"}{FREQUENCY[f.frequency] && <span className="muted">, {FREQUENCY[f.frequency]}</span>}</dd></div>
            <div><dt>Προσαρμογή δεδομένων</dt><dd>{["industrial_production", "retail_sales_volume", "wages"].includes(ind.id) ? "Ημερολογιακή στη σύγκριση με πέρυσι, και εποχική στον δείκτη" : ADJUSTED[f.seasonal_adjustment] ?? f.seasonal_adjustment}</dd></div>
            <div><dt>Τελευταίος έλεγχος δεδομένων</dt><dd>{period(f.retrieved_at.slice(0, 10))}</dd></div>
          </dl>
        )}
        </details>
      )}
      {related.length > 0 && <nav className="related" aria-label="Σχετικοί δείκτες"><h2>Σχετικοί δείκτες</h2><p>{related.map((i) => <a key={i.id} href={href(slug(i.id))}>{i.name}</a>)}</p></nav>}
    </div>
    </>
  );
}
