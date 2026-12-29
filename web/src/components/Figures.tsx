/** Small figures used in the KPI strip and the table: change, sparkline, range strip. */
import { clip, historicRange, info, series, type Geo } from "../lib/data";
import { num, signed, value } from "../lib/format";
import type { Indicator } from "../lib/indicators";

/** Headline figure. Values and change come rounded from the pipeline, so they always add up. */
export function headline(ind: Indicator) {
  const geo: Geo = ind.id === "ecb_deposit_rate" ? "EA" : "EL";
  const spec = ind.views[0], h = info(ind.id)?.headline_values[geo];
  return { geo, spec, pts: series(ind.id, geo, spec.view),
    last: h && { p: h.period, v: h.value }, prev: h?.previous != null && h.previous_period ? { p: h.previous_period, v: h.previous } : undefined, diff: h?.change ?? null };
}

export function Delta({ ind }: { ind: Indicator }) {
  const { diff, spec } = headline(ind);
  if (diff == null) return <span className="muted">–</span>;
  const good = ind.polarity === "neutral" || diff === 0 ? "neutral" : (diff > 0) === (ind.polarity === "up") ? "good" : "bad";
  const unit = ind.change === "pp" ? "π.μ." : "μον.";
  const words = { good: "βελτίωση", bad: "επιδείνωση", neutral: "" }[good];
  return (
    <span className={`delta delta-${good}`}>
      <span aria-hidden="true" className="delta-mark">{diff > 0 ? "▲" : diff < 0 ? "▼" : "■"}</span>
      <span className="num">{signed(diff, spec.decimals)}</span>{" "}
      <abbr title={ind.change === "pp" ? "ποσοστιαίες μονάδες" : "μονάδες"}>{unit}</abbr>
      {words && <span className="sr-only">, {words}</span>}
    </span>
  );
}

export function Sparkline({ ind, years = 10, w = 132, h = 32 }: { ind: Indicator; years?: number; w?: number; h?: number }) {
  const { pts } = headline(ind);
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
    <svg className={`spark spark-${headline(ind).geo}`} viewBox={`0 0 ${w} ${h}`} width={w} height={h} role="img"
      aria-label={`Τελευταία ${years} έτη: από ${num(min)} έως ${num(max)}`} preserveAspectRatio="none">
      {zero != null && <line className="spark-zero" x1={pad} x2={w - pad} y1={zero} y2={zero} />}
      <path className="spark-line" d={d} />
      <circle className="spark-dot" cx={X(last.t)} cy={Y(last.v!)} r={3} />
    </svg>
  );
}

/** The line-and-dot of the MoneyMinority logo, used as a figure: line = 20-year range, dot = now. */
export function RangeStrip({ ind }: { ind: Indicator }) {
  const { pts, spec } = headline(ind);
  const r = historicRange(pts, ind.step);
  if (!r) return <span className="muted">–</span>;
  const f = (v: number) => value(v, spec.unit, spec.decimals);
  return (
    <span className={`range range-${headline(ind).geo}`} role="img" aria-label={`Εύρος 20 ετών από ${f(r.min)} έως ${f(r.max)}. Οι μισές τιμές είναι μεταξύ ${f(r.q1)} και ${f(r.q3)}.`}
      title={`20 έτη: ${f(r.min)} έως ${f(r.max)}. Οι μισές τιμές: ${f(r.q1)} έως ${f(r.q3)}`}>
      <span className="range-track">
        <span className="range-band" style={{ left: `${r.band[0]}%`, width: `${Math.max(r.band[1] - r.band[0], 1)}%` }} />
        <span className="range-dot" style={{ left: `${r.pos}%` }} />
      </span>
    </span>
  );
}
