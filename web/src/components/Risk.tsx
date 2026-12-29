/** Recession risk: one row per indicator with past recessions shaded. Describes, never predicts; the note at the bottom says so. */
import { useMemo } from "react";
import { spikeLimit } from "../lib/chart-data";
import { END } from "../lib/data";
import { figure, period, when } from "../lib/format";
import { useStored } from "../lib/navigation";
import { chartOf, count, episodes, monitor, recent, RISK, shown, START, YEARS, type Row } from "../lib/recession";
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
  const input = useMemo(() => chartOf(row), [row]), spec = row.ind.views[0], past = episodes(row);
  return (
    <div className="risk-open" id={`risk-${row.id}`}>
      <p className="risk-read">{row.read}</p>
      <ChartCanvas input={input} className="risk-canvas" height={300} label={`${row.name}, ${when(row.last.p, spec, true)}: ${figure(row.last.v, spec)}.`} />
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
      <p className="lede">{count} δείκτες για την ελληνική οικονομία, στα χνάρια εκείνων που παρακολουθούν στις ΗΠΑ. Πάτησε έναν για να δεις το διάγραμμα.</p>
      <p className="keys risk-keys"><span><i className="key key-shade" />Παλιές υφέσεις στην Ελλάδα</span><span className="risk-span">Τελευταία {YEARS} χρόνια</span></p>
      {RISK.map((g) => (
        <section key={g.id} className="risk-group" aria-labelledby={`risk-g-${g.id}`}>
          <h2 id={`risk-g-${g.id}`}>{g.name}</h2>
          {g.rows.map((r) => {
            const spec = r.ind.views[0], on = open === r.id;
            return (
              <div key={r.id} className="risk-item">
                <h3><button type="button" className="risk-row" aria-expanded={on} aria-controls={on ? `risk-${r.id}` : undefined} onClick={() => setOpen(on ? "" : r.id)}>
                  <span className="risk-name">{r.name}<small>{r.note}</small></span>
                  <span className="risk-now"><b>{figure(r.last.v, spec)}</b><small>{when(r.last.p, spec)}</small></span>
                  <Mini row={r} />
                </button></h3>
                {on && <Open row={r} />}
              </div>
            );
          })}
        </section>
      ))}
      <details className="about">
        <summary><h2>Από πού προέρχονται η λίστα και οι υφέσεις;</h2></summary>
        <div>
          <h3>Η λίστα</h3><p>Ακολουθεί έναν <a href={DASHBOARD} target="_blank" rel="noreferrer">πίνακα 21 αμερικανικών δεικτών</a> που δημοσίευσε ο Barry Ritholtz. Για 14 από αυτούς βρήκαμε αντίστοιχα στοιχεία. Η καμπύλη επιτοκίων και το επιτόκιο της ΕΚΤ αφορούν όλη την Ευρωζώνη, τα υπόλοιπα την Ελλάδα. Προσθέσαμε το spread, τα τραπεζικά δάνεια και το οικονομικό κλίμα.</p>
          <h3>Τι λείπει</h3><p>Στις πηγές που χρησιμοποιούμε δεν βρήκαμε κατάλληλη ελληνική σειρά για το 2ετές ομόλογο, τις νέες αιτήσεις για επίδομα ανεργίας, τις πωλήσεις νέων και παλιών κατοικιών, την προσωρινή απασχόληση, την πορεία κάθε περιφέρειας και την ποσότητα χρήματος.</p>
          <h3>Οι υφέσεις</h3><p>Η Ελλάδα δεν έχει επίσημο ημερολόγιο υφέσεων. Τις υπολογίζουμε από το τριμηνιαίο ΑΕΠ με τον κανόνα Harding-Pagan, που βρίσκει πότε το ΑΕΠ έφτασε στο υψηλότερο και στο χαμηλότερο σημείο του. Όταν αναθεωρείται το ΑΕΠ, μπορεί να αλλάξουν και οι ημερομηνίες. Η πτώση του 2014 έως 2016 ήταν μικρή, οπότε είναι η πιο αβέβαιη.{monitor && ` Στοιχεία ΑΕΠ έως ${period(monitor.gdp_until)}.`}</p>
        </div>
      </details>
      <aside className="risk-note" aria-labelledby="risk-note">
        <h2 id="risk-note">Οι δείκτες αυτοί δεν προβλέπουν ύφεση</h2>
        <p>Δείχνουν πού βρίσκεται η οικονομία σήμερα και πώς κινήθηκε στις παλιές υφέσεις. Δοκιμάσαμε 10 από αυτούς στις παλιές ελληνικές υφέσεις και κανένας δεν προειδοποίησε αξιόπιστα έναν χρόνο πριν. Γι’ αυτό δεν δίνουμε πιθανότητα ή βαθμό κινδύνου. Καλοί αριθμοί σήμερα δεν σημαίνουν ότι δεν μπορεί να έρθει ύφεση.</p>
      </aside>
    </div>
  );
}
