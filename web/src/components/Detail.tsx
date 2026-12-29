/** One indicator on its own address: the figure, the large chart, the facts behind it. */
import { info, updatedAt } from "../lib/data";
import { num, period, value } from "../lib/format";
import { INDICATORS, slug, type Indicator } from "../lib/indicators";
import { ChartPanel } from "./ChartPanel";
import { Delta, headline, RangeStrip } from "./Figures";

const FREQUENCY = { Q: "Κάθε τρίμηνο", M: "Κάθε μήνα", IRREGULAR: "Όταν αλλάζει" };
const ADJUSTED: Record<string, string> = { NSA: "Καμία", SA: "Εποχική", CA: "Ημερολογιακή", SCA: "Εποχική και ημερολογιακή" };

export function Detail({ ind }: { ind: Indicator }) {
  const { geo, last, prev, spec } = headline(ind), f = info(ind.id);
  const ea = f?.headline_values.EA, show = (v: number) => value(v, spec.unit, spec.decimals);
  const due = f?.next_release_by[geo];
  const related = INDICATORS.filter((i) => i.group === ind.group && i !== ind);
  return (
    <div className="wrap detail">
      <a className="back" href="#">Όλοι οι δείκτες</a>
      <h1>{ind.name}</h1>
      {last && (
        <div className="detail-now">
          <p className="detail-value"><span>{num(last.v, spec.decimals)}</span>{spec.unit === "percent" && <small>%</small>}</p>
          <p>{period(last.p, true)}<br /><Delta ind={ind} />{prev && <span className="muted"> από {show(prev.v)}, {period(prev.p)}</span>}
            {geo === "EL" && ea && <><br /><span className="muted">Ευρωζώνη {show(ea.value)}, {period(ea.period)}</span></>}</p>
          <div className="detail-range"><span className="muted">Θέση στην 20ετία</span><RangeStrip ind={ind} /></div>
        </div>
      )}
      <ChartPanel ind={ind} height={460} heading="h2" plain />
      {f && (
        <dl className="sheet">
          <div><dt>Νέα στοιχεία</dt><dd>{FREQUENCY[f.frequency]}{due && due >= updatedAt ? `, τα επόμενα αναμένονται έως ${period(due, true)}` : ""}</dd></div>
          <div><dt>Διόρθωση</dt><dd>{ind.id === "industrial_production" || ind.id === "retail_sales_volume" ? "Ημερολογιακή στην ετήσια μεταβολή, και εποχική στον δείκτη" : ADJUSTED[f.seasonal_adjustment] ?? f.seasonal_adjustment}</dd></div>
          <div><dt>Τελευταία λήψη από την πηγή</dt><dd>{period(f.retrieved_at.slice(0, 10), true)}</dd></div>
        </dl>
      )}
      {related.length > 0 && <nav className="related" aria-label="Σχετικοί δείκτες"><h2>Σχετικοί δείκτες</h2>{related.map((i) => <a key={i.id} href={`#${slug(i.id)}`}>{i.name}</a>)}</nav>}
    </div>
  );
}
