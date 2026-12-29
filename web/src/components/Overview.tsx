/** Overview: a lead band where statements drive the chart, KPI strip, comparison, table. */
import { useEffect, useMemo, useRef, useState } from "react";
import type { ChartInput } from "../lib/chart-data";
import { info, series, type Geo } from "../lib/data";
import { lowerFirst, num, period, value } from "../lib/format";
import { byId } from "../lib/indicators";
import { ChartCanvas } from "./ChartCanvas";
import { Delta, headline } from "./Figures";
import { IndicatorTable } from "./IndicatorTable";

/** Latest period that both areas have, so the comparison is like for like. */
export function pair(id: string) {
  const ind = byId(id), spec = ind.views[0], f = (x: number) => value(x, spec.unit, spec.decimals);
  const h = info(id)?.headline_values;
  if (h?.EL && h.EA && h.EL.period === h.EA.period) return { ind, spec, p: h.EL.period, el: h.EL.value, ea: h.EA.value, f };
  const [el, ea] = (["EL", "EA"] as Geo[]).map((g) => new Map(series(id, g, spec.view).filter((p) => p.v != null).map((p) => [p.p, p.v!])));
  const p = [...el.keys()].filter((k) => ea.has(k)).at(-1);
  if (!p) return null;
  const r = (x: number) => Number(x.toFixed(spec.decimals));
  return { ind, spec, p, el: r(el.get(p)!), ea: r(ea.get(p)!), f };
}

const LEADS = ["real_gdp", "unemployment_rate", "hicp_inflation"];
/** The lead band already shows growth, unemployment and inflation, so the strip shows four others. */
const STRIP = ["industrial_production", "employment", "government_debt", "greek_10y_yield"];

/** One statement per indicator, written by rule from the data. */
export function statement(id: string) {
  const x = pair(id);
  if (!x) return null;
  const { el, ea, f } = x;
  const side = (hi: string, lo: string, eq: string) => (el > ea ? hi : el < ea ? lo : eq);
  const text = id === "real_gdp"
    ? { head: el >= 0 ? "Η οικονομία μεγαλώνει" : "Η οικονομία συρρικνώνεται", body: `${side("Καλύτερη", "Χειρότερη", "Ίδια")} επίδοση ${side("από", "από", "με")} την Ευρωζώνη, όπου η μεταβολή είναι ${f(ea)}.` }
    : id === "unemployment_rate"
      ? { head: "Τόσοι ψάχνουν δουλειά", body: `${side("Πάνω από τον μέσο όρο", "Κάτω από τον μέσο όρο", "Όσο και ο μέσος όρος")} της Ευρωζώνης, που είναι ${f(ea)}.` }
      : { head: el >= 0 ? "Οι τιμές ανεβαίνουν" : "Οι τιμές πέφτουν", body: `${side("Πιο γρήγορα", "Πιο αργά", "Με τον ίδιο ρυθμό")} ${side("από την", "από την", "με την")} Ευρωζώνη, όπου ο πληθωρισμός είναι ${f(ea)}.` };
  return { ...x, ...text };
}

export function Overview() {
  const [lead, setLead] = useState(0);
  const chart = useRef<HTMLDivElement>(null), picked = useRef(false);
  // After a click, bring the chart into view if it is below the fold.
  useEffect(() => { if (picked.current) chart.current!.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [lead]);
  return (
    <>
        <section className="band"><div className="wrap band-in">
          <div className="band-text">
            <h1>Η ελληνική οικονομία με μια ματιά</h1>
            <p className="band-sub">Παρακολούθησε την πορεία της ελληνικής οικονομίας μέσα από τους σημαντικότερους οικονομικούς δείκτες.</p>
            <div className="says" role="group" aria-label="Διάλεξε διάγραμμα">
              {LEADS.map((l, i) => {
                const s = statement(l);
                return s && (
                  <button key={l} type="button" aria-pressed={i === lead} onClick={() => { picked.current = true; setLead(i); }}>
                    <span className="say-num">{num(s.el, s.spec.decimals)}<small>%</small></span>
                    <span className="say-text"><strong>{s.head}</strong> <span>{s.body}</span></span>
                    <span className="say-go">{i === lead ? "Φαίνεται παρακάτω" : "Δες το διάγραμμα"}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div></section>
        <div className="wrap">
          <div ref={chart} className="lead-chart"><LeadChart id={LEADS[lead]} /></div>
          <section className="kpis" aria-label="Βασικοί δείκτες">{STRIP.map((id) => <Kpi key={id} id={id} />)}</section>
          <Versus />
          <IndicatorTable />
        </div>
    </>
  );
}

function Kpi({ id }: { id: string }) {
  const ind = byId(id);
  const { last, spec } = headline(ind);
  return (
    <div className="kpi">
      <h2 className="kpi-name">{ind.short}</h2>
      <p className="kpi-note">{lowerFirst(spec.label)}</p>
      <p className="kpi-value">{last ? <><span className="num">{num(last.v!, spec.decimals)}</span>{spec.unit === "percent" && <span className="kpi-unit">%</span>}</> : "–"}</p>
      <p className="kpi-delta"><Delta ind={ind} /></p>
      <p className="kpi-date">{last ? period(last.p) : "Μη διαθέσιμο"}</p>
    </div>
  );
}

function LeadChart({ id }: { id: string }) {
  const ind = byId(id), spec = ind.views[0], x = pair(id);
  const input = useMemo<ChartInput>(() => ({ ind, spec, geos: ["EL", "EA"], years: 0, notes: true }), [ind, spec]);
  return (
    <figure className="band-chart">
      <figcaption><h2>{ind.title}</h2><p>{ind.name}, {spec.note}</p>
        <p className="band-keys"><span><i className="key key-EL" />Ελλάδα</span><span><i className="key key-EA" />Ευρωζώνη</span>{ind.refLine && <span className="ref-key"><i className="key" />{ind.refLine.label}</span>}</p></figcaption>
      <ChartCanvas input={input} className="band-canvas" label={x ? `${ind.name}, ${period(x.p, true)}: Ελλάδα ${x.f(x.el)}, Ευρωζώνη ${x.f(x.ea)}. Οι τιμές υπάρχουν στον πίνακα δεικτών.` : ind.name} />
      <p className="band-src">Πηγή: Eurostat{ind.views.length > 1 ? ", υπολογισμοί MoneyMinority" : ""}. {x && `Τελευταία παρατήρηση: ${period(x.p, true)}.`} <a href={info(id)?.source_url} target="_blank" rel="noreferrer">Δες την πηγή</a></p>
    </figure>
  );
}

const VERSUS = ["real_gdp", "industrial_production", "retail_sales_volume", "unemployment_rate", "youth_unemployment_rate", "hicp_inflation"];
/** Dumbbell plot: every row is a percentage, so all rows can share one axis. */
function Versus() {
  const rows = VERSUS.map(pair).filter((r) => r != null);
  const all = rows.flatMap((r) => [r.el, r.ea]);
  const step = 5, lo = Math.floor(Math.min(0, ...all) / step) * step, hi = Math.ceil(Math.max(...all) / step) * step;
  const X = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const ticks = Array.from({ length: (hi - lo) / step + 1 }, (_, i) => lo + i * step);
  return (
    <section className="versus">
      <div className="versus-text">
        <h2>Ελλάδα και Ευρωζώνη</h2>
        <p>Όσο πιο μακριά βρίσκονται οι δύο τελείες, τόσο περισσότερο διαφέρουμε από τον μέσο όρο της Ευρωζώνης.</p>
        <p className="band-keys"><span><i className="dot dot-EL" />Ελλάδα</span><span><i className="dot dot-EA" />Ευρωζώνη</span></p>
        <p className="versus-note">Κάθε γραμμή χρησιμοποιεί την πιο πρόσφατη περίοδο που έχουν και οι δύο.</p>
      </div>
      <div className="db" role="table" aria-label="Σύγκριση Ελλάδας και Ευρωζώνης">
        {rows.map((r) => (
          <div className="db-row" role="row" key={r.ind.id}>
            <span className="db-name" role="rowheader">{r.ind.name}<small>{r.spec.view === "yoy_pct" ? "ετήσια μεταβολή, " : ""}{period(r.p)}</small></span>
            <span className="db-plot" aria-hidden="true">
              {ticks.map((t) => <i key={t} className={t === 0 ? "db-grid db-zero" : "db-grid"} style={{ left: `${X(t)}%` }} />)}
              <i className="db-line" style={{ left: `${X(Math.min(r.el, r.ea))}%`, width: `${Math.abs(X(r.el) - X(r.ea))}%` }} />
              <i className="dot dot-EA" style={{ left: `${X(r.ea)}%` }} /><i className="dot dot-EL" style={{ left: `${X(r.el)}%` }} />
            </span>
            <span className="db-val" role="cell"><span className="sr-only">Ελλάδα </span>{r.f(r.el)}</span>
            <span className="db-val db-ea" role="cell"><span className="sr-only">Ευρωζώνη </span>{r.f(r.ea)}</span>
          </div>
        ))}
        <div className="db-row db-axis" aria-hidden="true"><span /><span className="db-plot">{ticks.map((t) => <i key={t} style={{ left: `${X(t)}%` }}>{num(t, 0)}%</i>)}</span><span className="db-val">Ελλάδα</span><span className="db-val db-ea">Ευρωζώνη</span></div>
      </div>
    </section>
  );
}
