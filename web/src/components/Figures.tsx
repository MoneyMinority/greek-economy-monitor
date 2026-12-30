/** Small figures: change with its explanation, sparkline, position in 20 years. */
import { clip, historicRange, info, series, type Geo } from "../lib/data";
import { figure, signed, value, when } from "../lib/format";
import { chartView, type Indicator } from "../lib/indicators";
import { Tip } from "./Tip";

/** Headline figure. Values and change come rounded from the pipeline, so they always add up. */
export function headline(ind: Indicator) {
  const geo: Geo = ind.id === "ecb_deposit_rate" ? "EA" : "EL";
  const spec = ind.views[0], h = info(ind.id)?.headline_values[geo];
  return { geo, spec, pts: series(ind.id, geo, spec.view),
    last: h && { p: h.period, v: h.value }, prev: h?.previous != null && h.previous_period ? { p: h.previous_period, v: h.previous } : undefined, diff: h?.change ?? null };
}
const UNITS = { pp: ["π.μ.", "ποσοστιαία μονάδα", "ποσοστιαίες μονάδες"], pts: ["μον.", "μονάδα ισοζυγίου", "μονάδες ισοζυγίου"], index: ["μον. δείκτη", "μονάδα δείκτη", "μονάδες δείκτη"], eur: ["€", "ευρώ", "ευρώ"] };
export const longUnit = (ind: Indicator, n: number) => UNITS[ind.change][Math.abs(n) === 1 ? 1 : 2];

/** What the change of a rate means, so that a slower rise is not read as a fall. */
export function pace(ind: Indicator, now: number, before: number): string {
  if (!ind.views[0].growth || now === before || now === 0 || before === 0) return "";
  const prices = ind.group === "prices", slower = Math.abs(now) < Math.abs(before);
  if (now > 0 !== before > 0) return prices ? `Οι τιμές πέρασαν ${now > 0 ? "από μείωση σε αύξηση" : "από αύξηση σε μείωση"}.` : now > 0 ? "Πέρασε από μείωση σε αύξηση." : "Πέρασε από αύξηση σε μείωση.";
  if (prices) return `Οι τιμές συνεχίζουν να ${now > 0 ? "ανεβαίνουν" : "πέφτουν"}, με πιο ${slower ? "αργό" : "γρήγορο"} ρυθμό.`;
  return `Η ${now > 0 ? "αύξηση" : "μείωση"} συνεχίζεται, με πιο ${slower ? "αργό" : "γρήγορο"} ρυθμό.`;
}

/** The change since the previous observation. The two values behind it open on hover, focus or tap. */
export function Delta({ ind }: { ind: Indicator }) {
  const { diff, spec, last, prev } = headline(ind);
  if (diff == null || !last || !prev) return <span className="muted">–</span>;
  const good = ind.polarity === "neutral" || diff === 0 ? "neutral" : (diff > 0) === (ind.polarity === "up") ? "good" : "bad";
  const words = { good: "συνήθως θετική αλλαγή", bad: "συνήθως αρνητική αλλαγή", neutral: "" }[good];
  const what = spec.growth ? "μεταβολή από πέρυσι" : "μέτρηση", note = pace(ind, last.v, prev.v);
  return (
    <Tip className={`delta delta-${good}`} tip={<>
      <span className="tip-row"><span>Τρέχουσα {what}<small>{when(last.p, spec)}</small></span><b>{figure(last.v, spec)}</b></span>
      <span className="tip-row"><span>Προηγούμενη {what}<small>{when(prev.p, spec)}</small></span><b>{figure(prev.v, spec)}</b></span>
      <span className="tip-row"><span>Διαφορά</span><b>{signed(diff, spec.decimals)} {longUnit(ind, diff)}</b></span>
      {note && <span className="tip-note">{note}</span>}
    </>}>
      <span aria-hidden="true" className="delta-mark">{diff > 0 ? "▲" : diff < 0 ? "▼" : "■"}</span>
      <span className="num">{signed(diff, spec.decimals)}</span> <span className="delta-unit">{UNITS[ind.change][0]}</span>
      {words && <span className="sr-only">, {words}</span>}
    </Tip>
  );
}

export function Sparkline({ ind, years = 10, w = 156, h = 40 }: { ind: Indicator; years?: number; w?: number; h?: number }) {
  const { geo } = headline(ind), spec = chartView(ind), pts = series(ind.id, geo, spec.view);
  const s = clip(pts, years, ind.step);
  const ok = s.filter((x) => x.v != null);
  if (ok.length < 2) return <span className="muted">–</span>;
  const pad = 4;
  const vals = ok.map((x) => x.v!);
  const min = Math.min(...vals), max = Math.max(...vals);
  const t0 = s[0].t, t1 = s[s.length - 1].t;
  const X = (t: number) => pad + ((t - t0) / (t1 - t0)) * (w - 2 * pad);
  const Y = (v: number) => h - pad - ((v - min) / (max - min || 1)) * (h - 2 * pad);
  let d = "", pen = false, prevY = 0;
  for (const x of s) {
    if (x.v == null) { pen = false; continue; }
    const [a, b] = [X(x.t).toFixed(1), Y(x.v).toFixed(1)];
    d += pen ? (ind.step ? `L${a} ${prevY.toFixed(1)}L${a} ${b}` : `L${a} ${b}`) : `M${a} ${b}`;
    pen = true; prevY = Y(x.v);
  }
  const last = ok[ok.length - 1];
  const zero = min < 0 && max > 0 ? Y(0) : null;
  return (
    <svg className={`spark spark-${geo}`} viewBox={`0 0 ${w} ${h}`} width={w} height={h} role="img"
      aria-label={`Τελευταία ${years} έτη: από ${value(min, spec.unit, spec.decimals)} έως ${value(max, spec.unit, spec.decimals)}`} preserveAspectRatio="none">
      {zero != null && <line className="spark-zero" x1={pad} x2={w - pad} y1={zero} y2={zero} />}
      <path className="spark-line" d={d} />
      <circle className="spark-dot" cx={X(last.t)} cy={Y(last.v!)} r={3} />
    </svg>
  );
}

/** The line-and-dot of the MoneyMinority logo, used as a figure: line = lowest to highest, dot = now. */
export function RangeStrip({ ind }: { ind: Indicator }) {
  const { pts, spec, geo } = headline(ind);
  const r = historicRange(pts, ind.step);
  if (!r) return null;
  const f = (v: number) => value(v, spec.unit, spec.decimals), span = r.since ? `από το ${r.since}` : "της τελευταίας 20ετίας";
  return (
    <div className="position">
      <p className="position-name">{r.since ? `Θέση από το ${r.since}` : "Θέση στην 20ετία"} <Tip label="Πώς υπολογίζεται η θέση;" tip={<>
        <span>Η γραμμή πηγαίνει από τη χαμηλότερη ως την υψηλότερη τιμή {span}. Η τελεία είναι η τρέχουσα τιμή και το έντονο τμήμα περιέχει τις μισές παρατηρήσεις.</span>
        <span className="tip-note">Η τρέχουσα τιμή είναι υψηλότερη από το {r.above}% των προηγούμενων παρατηρήσεων {span}. Υψηλότερη δεν σημαίνει καλύτερη.</span>
      </>} /></p>
      <span className={`range range-${geo}`} aria-hidden="true">
        <span className="range-track">
          <span className="range-band" style={{ left: `${r.band[0]}%`, width: `${Math.max(r.band[1] - r.band[0], 1)}%` }} />
          <span className="range-dot" style={{ left: `${r.pos}%` }} />
        </span>
      </span>
      <p className="position-ends"><span><span className="sr-only">Χαμηλότερη τιμή </span>{f(r.min)}</span><span><span className="sr-only">Υψηλότερη τιμή </span>{f(r.max)}</span></p>
    </div>
  );
}
