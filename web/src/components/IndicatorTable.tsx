/** All indicators by topic. Rows open in place, more than one at a time. */
import { Fragment, useId } from "react";
import { isOverdue, load } from "../lib/data";
import { figure, lowerFirst, normalize, period } from "../lib/format";
import { GROUPS, INDICATORS, type Indicator } from "../lib/indicators";
import { useStored } from "../lib/navigation";
import { ChartPanel } from "./ChartPanel";
import { Delta, headline, Sparkline } from "./Figures";
import { Tip } from "./Tip";

const COLS = 6;

export function IndicatorTable() {
  const [query, setQuery] = useStored("query", "");
  const [group, setGroup] = useStored("group", "");
  const [open, setOpen] = useStored<string[]>("open-rows", []);
  const q = normalize(query.trim());
  const match = (i: Indicator) => (!group || i.group === group) && (!q || normalize(`${i.name} ${i.short} ${i.aliases}`).includes(q));
  const groups = GROUPS.map((g) => ({ ...g, rows: INDICATORS.filter((i) => i.group === g.id && match(i)) })).filter((g) => g.rows.length);
  return (
    <section className="indicators" id="indicators" aria-label="Όλοι οι δείκτες">
      <div className="indicators-head">
        <h2>Όλοι οι δείκτες</h2>
        <div className="filters">
          <label><span className="sr-only">Αναζήτηση δείκτη</span><input type="search" placeholder="Αναζήτηση δείκτη" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
          <label><span className="sr-only">Κατηγορία</span>
            <select value={group} onChange={(e) => setGroup(e.target.value)}><option value="">Όλες οι κατηγορίες</option>{GROUPS.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
          </label>
        </div>
      </div>
      {groups.length === 0 ? (
        <div className="state" role="status"><strong>Δεν βρέθηκε δείκτης.</strong> <button type="button" className="link" onClick={() => { setQuery(""); setGroup(""); }}>Καθαρισμός φίλτρων</button></div>
      ) : (
        <table className="itable" role="table">
          <thead role="rowgroup"><tr role="row">
            <th role="columnheader" scope="col" className="c-name">Δείκτης</th><th role="columnheader" scope="col" className="c-num">Τελευταία τιμή</th><th role="columnheader" scope="col" className="c-num c-delta">Διαφορά <Tip label="Τι σημαίνει η διαφορά;" tip={<><span>Διαφορά σε σχέση με την προηγούμενη διαθέσιμη μέτρηση του δείκτη.</span><span className="tip-note">π.μ.: ποσοστιαίες μονάδες. μον.: μονάδες. Πέρασε πάνω από έναν αριθμό για να δεις από πού βγαίνει.</span></>} /></th>
            <th role="columnheader" scope="col" className="c-date">Περίοδος</th>
            <th role="columnheader" scope="col" className="c-spark">Τελευταία 10 έτη</th><th role="columnheader" scope="col" className="c-open"><span className="sr-only">Διάγραμμα</span></th>
          </tr></thead>
          {groups.map((g) => (
            <tbody key={g.id} role="rowgroup">
              <tr className="g-row" role="row"><th role="rowheader" colSpan={COLS} scope="colgroup"><span>{g.name}</span></th></tr>
              {g.rows.map((i) => <Row key={i.id} ind={i} open={open.includes(i.id)} toggle={() => setOpen(open.includes(i.id) ? open.filter((x) => x !== i.id) : [...open, i.id])} />)}
            </tbody>
          ))}
        </table>
      )}
    </section>
  );
}

function Row({ ind, open, toggle }: { ind: Indicator; open: boolean; toggle: () => void }) {
  const { geo, last, spec } = headline(ind);
  const id = useId();
  return (
    <Fragment>
      <tr className={`i-row${open ? " is-open" : ""}`} role="row" onClick={toggle} onPointerEnter={() => void load(ind.id).catch(() => {})}>
        <th role="rowheader" scope="row" className="c-name"><span className="i-name">{ind.name}</span><span className="i-note">{lowerFirst(spec.label)}</span></th>
        <td role="cell" className="c-num c-last"><span className="num">{figure(last?.v, spec)}</span></td>
        <td role="cell" className="c-num c-delta"><Delta ind={ind} /></td>
        <td role="cell" className="c-date">{last ? period(last.p) : "Μη διαθέσιμο"}{isOverdue(ind.id, geo) && <small className="late-mark">καθυστερεί</small>}</td>
        <td role="cell" className="c-spark"><Sparkline ind={ind} /></td>
        <td role="cell" className="c-open">
          <button type="button" aria-expanded={open} aria-controls={id} aria-label={`${open ? "Κλείσιμο" : "Άνοιγμα"} διαγράμματος: ${ind.name}`} onClick={(e) => { e.stopPropagation(); toggle(); }}>
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.75" /></svg>
          </button>
        </td>
      </tr>
      {open && <tr id={id} className="x-row" role="row"><td role="cell" colSpan={COLS}><ChartPanel ind={ind} height={380} /></td></tr>}
    </Fragment>
  );
}
