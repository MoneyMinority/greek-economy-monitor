/** Recession risk: indicators for Greece from the most to the least important, with past recessions shaded. Describes, never predicts; the note at the bottom says so. */
import { useMemo } from "react";
import { spikeLimit } from "../lib/chart-data";
import { END } from "../lib/data";
import { figure, period, when } from "../lib/format";
import { useStored } from "../lib/navigation";
import { chartOf, episodes, monitor, PARTS, recent, ROWS, SCORED_FROM, shown, START, YEARS, type Row } from "../lib/recession";
import { ChartCanvas } from "./ChartCanvas";

export const RISK_NAME = "Κίνδυνος ύφεσης";
const DASHBOARD = "https://ritholtz.com/wp-content/uploads/2026/12/recession-indicators-public-v3.html";

/** All rows share one time axis, so the grey bands line up down the page. */
function Mini({ row }: { row: Row }) {
  const W = 300, H = 52, pad = 5, pts = recent(row), cap = spikeLimit(chartOf(row))?.limit ?? Infinity;
  const v = pts.flatMap((p) => (p.v == null ? [] : [Math.min(p.v, cap)]));
  if (v.length < 2) return null;
  const min = Math.min(...v), max = Math.max(...v);
  const x = (t: number) => ((t - START) / (END - START)) * (W - 2 * pad) + pad, y = (n: number) => H - pad - ((Math.min(n, cap) - min) / (max - min || 1)) * (H - 2 * pad);
  let pen = false;
  const d = pts.map((p) => { if (p.v == null) { pen = false; return ""; } const s = `${pen ? "L" : "M"}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`; pen = true; return s; }).join("");
  const end = pts.filter((p) => p.v != null).at(-1)!, line = row.ind.refLine?.at ?? 0;
  return (
    <svg className={`mini mini-${row.geo}`} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" preserveAspectRatio="none">
      {shown.map((r) => <rect key={r.name} x={x(r.from)} width={x(r.to) - x(r.from)} y={0} height={H} />)}
      {line > min && line < max && <line x1={0} x2={W} y1={y(line)} y2={y(line)} />}
      <path d={d} /><path className="mini-dot" d={`M${x(end.t).toFixed(1)} ${y(end.v!).toFixed(1)}h0`} />
    </svg>
  );
}

function Open({ row }: { row: Row }) {
  const input = useMemo(() => chartOf(row), [row]), spec = row.ind.views[0], past = episodes(row), cut = spikeLimit(input);
  return (
    <div className="risk-open" id={`risk-${row.id}`}>
      <p className="risk-read">{row.read}{row.score != null && <span>Στις παλιές υφέσεις: σε {row.score} από τις 100 συγκρίσεις, ένας μήνας ύφεσης ήταν χειρότερος από έναν ήρεμο μήνα.</span>}</p>
      <ChartCanvas input={input} className="risk-canvas" height={300} label={`${row.name}, ${when(row.last.p, spec, true)}: ${figure(row.last.v, spec)}.`} />
      {cut && <p className="risk-cut">Το διάγραμμα σταματά στο {figure(cut.limit, { ...spec, decimals: 0 })}. Η υψηλότερη τιμή ήταν {figure(cut.clipped[0].v, spec)}, {when(cut.clipped[0].p, spec)}.</p>}
      {past.length > 0 && (
        <table className="past">
          <caption className="sr-only">{row.name} στις υφέσεις</caption>
          <thead><tr><th scope="col">Ύφεση</th><th scope="col">Όταν άρχισε</th><th scope="col">{row.worst === "max" ? "Υψηλότερο σημείο" : "Χαμηλότερο σημείο"}</th></tr></thead>
          <tbody>{past.map((e) => <tr key={e.name}><th scope="row">{e.name}</th><td>{figure(e.start.v, spec)}</td><td>{figure(e.worst.v, spec)}</td></tr>)}</tbody>
        </table>
      )}
      <div className="main-foot">
        <p>Πηγή: <a href={row.source.url} target="_blank" rel="noreferrer">{row.source.label}</a>{row.computed && " · Υπολογισμοί MoneyMinority"}</p>
        {row.page && <a className="explore" href={row.page}>Περισσότερα για τον δείκτη →</a>}
      </div>
    </div>
  );
}

export function Risk() {
  const [open, setOpen] = useStored("recession-open", "");
  return (
    <div className="wrap charts risk">
      <h1>{RISK_NAME}</h1>
      <p className="lede">{ROWS.length} δείκτες για την Ελλάδα, από τον πιο σημαντικό στον λιγότερο σημαντικό. Ψηλά είναι όσοι έδειξαν πιο καθαρά τις παλιές ελληνικές υφέσεις.</p>
      <p className="keys risk-keys"><span><i className="key key-shade" />Παλιές υφέσεις στην Ελλάδα</span><span className="risk-span">Τελευταία {YEARS} χρόνια</span></p>
      {PARTS.map((g, i) => (
        <section key={g.name} className="risk-group" aria-labelledby={`risk-g-${i}`}>
          <h2 id={`risk-g-${i}`}>{g.name}</h2>
          {g.rows.map((r) => {
            const spec = r.ind.views[0], on = open === r.id;
            return (
              <div key={r.id} className="risk-item">
                <h3><button type="button" className="risk-row" aria-expanded={on} aria-controls={on ? `risk-${r.id}` : undefined} onClick={() => setOpen(on ? "" : r.id)}>
                  <span className="risk-rank"><span className="sr-only">Θέση </span>{r.rank}</span>
                  <span className="risk-name">{r.name}<small>{r.note}</small></span>
                  <span className="risk-now"><b>{figure(r.last.v, spec)}</b><small>{when(r.last.p, spec)}</small></span>
                  <Mini row={r} />
                  <i className="risk-arrow" aria-hidden="true" />
                </button></h3>
                {on && <Open row={r} />}
              </div>
            );
          })}
        </section>
      ))}
      <details className="about">
        <summary><h2>Πώς βγήκε η κατάταξη;</h2></summary>
        <div>
          <h3>Η σειρά</h3><p>Συγκρίναμε κάθε μήνα ύφεσης με κάθε ήρεμο μήνα από το {SCORED_FROM}. Όσο πιο συχνά ένας δείκτης ήταν χειρότερος στην ύφεση, τόσο πιο ψηλά μπαίνει. Στο 50 στα 100 θα ήταν σαν να ρίχνεις κέρμα. Το ΑΕΠ μπαίνει πρώτο, γιατί από αυτό υπολογίζουμε τις υφέσεις.</p>
          <h3>Τι να προσέξω</h3><p>Οι περισσότεροι μήνες ύφεσης είναι από την κρίση του 2007 έως 2013, οπότε εκείνη μετράει πιο πολύ. Διαφορές λίγων μονάδων ανάμεσα σε δύο δείκτες δεν έχουν σημασία.</p>
          <h3>Ποιοι δείκτες μπήκαν</h3><p>Ξεκινήσαμε από έναν <a href={DASHBOARD} target="_blank" rel="noreferrer">πίνακα αμερικανικών δεικτών</a> του Barry Ritholtz και κρατήσαμε όσους έχουν ελληνικά στοιχεία και νόημα για την Ελλάδα. Προσθέσαμε το spread, τον τουρισμό, τα τραπεζικά δάνεια και το οικονομικό κλίμα. Η καμπύλη επιτοκίων έμεινε έξω, γιατί στην Ελλάδα δεν ξεχώριζε τις υφέσεις.</p>
          <h3>Οι υφέσεις</h3><p>Η Ελλάδα δεν έχει επίσημο ημερολόγιο υφέσεων. Τις υπολογίζουμε από το τριμηνιαίο ΑΕΠ με τον κανόνα Harding-Pagan, που βρίσκει πότε το ΑΕΠ έφτασε στο υψηλότερο και στο χαμηλότερο σημείο του. Όταν αναθεωρείται το ΑΕΠ, μπορεί να αλλάξουν και οι ημερομηνίες. Η πτώση του 2014 έως 2016 ήταν μικρή, οπότε είναι η πιο αβέβαιη.{monitor && ` Στοιχεία ΑΕΠ έως ${period(monitor.gdp_until)}.`}</p>
        </div>
      </details>
      <aside className="risk-note" aria-labelledby="risk-note">
        <h2 id="risk-note">Οι δείκτες αυτοί δεν προβλέπουν ύφεση</h2>
        <p>Δείχνουν πού βρίσκεται η οικονομία σήμερα και πώς κινήθηκε στις παλιές υφέσεις. Δοκιμάσαμε 10 από αυτούς στις παλιές ελληνικές υφέσεις και κανένας δεν προειδοποίησε αξιόπιστα έναν χρόνο πριν. Η κατάταξη δείχνει πόσο καθαρά φάνηκαν οι παλιές υφέσεις και όχι ποιος δείκτης προβλέπει την επόμενη. Γι’ αυτό δεν δίνουμε πιθανότητα ή βαθμό κινδύνου. Καλοί αριθμοί σήμερα δεν σημαίνουν ότι δεν μπορεί να έρθει ύφεση.</p>
      </aside>
    </div>
  );
}
