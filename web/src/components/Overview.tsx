/** Overview: three statements that drive one chart, eight figures, the euro area, all indicators. Everything else is one click away. */
import { useEffect, useMemo, useRef } from "react";
import type { ChartInput } from "../lib/chart-data";
import { info } from "../lib/data";
import { lowerFirst, num, period, when } from "../lib/format";
import { byId, slug } from "../lib/indicators";
import { href, useStored } from "../lib/navigation";
import { ChartCanvas } from "./ChartCanvas";
import { isWorse, lags } from "../lib/standing";
import { Delta, headline } from "./Figures";
import { GreeceKey } from "./GreeceKey";
import { IndicatorTable } from "./IndicatorTable";
import { pair, Versus } from "./Versus";

export const LEADS = ["real_gdp", "unemployment_rate", "hicp_inflation"];

/** The statements already show growth, unemployment and inflation, so the figures show eight others: economy and state first, then households. */
const STRIP = ["industrial_production", "employment", "government_debt", "greek_10y_yield", "wages", "house_prices", "tourism_nights", "retail_sales_volume"];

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
  const [lead, setLead] = useStored("lead", 0);
  const chart = useRef<HTMLDivElement>(null), picked = useRef(false);
  // After a click, bring the chart into view if it is below the fold.
  useEffect(() => { if (picked.current) chart.current!.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [lead]);
  return (
    <>
      <section className="band"><div className="wrap">
        <h1>Η ελληνική οικονομία με μια ματιά</h1>
        <p className="band-sub">Παρακολούθησε την πορεία της ελληνικής οικονομίας μέσα από τους σημαντικότερους οικονομικούς δείκτες.</p>
        <div className="says" role="group" aria-label="Διάλεξε διάγραμμα">
          {LEADS.map((l, i) => {
            const s = statement(l);
            return s && (
              <button key={l} type="button" className={isWorse(s.el, s.ea, s.ind.better, s.spec.decimals) ? "lags" : undefined} aria-pressed={i === lead} onClick={() => { picked.current = true; setLead(i); }}>
                <span className="say-num">{num(s.el, s.spec.decimals)}<small>%</small></span>
                <span className="say-text"><strong>{s.head}</strong> <span>{s.body}</span></span>
                <span className="say-go">{i === lead ? "Φαίνεται παρακάτω" : "Δες το διάγραμμα"}</span>
              </button>
            );
          })}
        </div>
      </div></section>
      <div className="wrap">
        <div ref={chart} className="lead-chart"><LeadChart id={LEADS[lead]} /></div>
        <section className="strip" aria-label="Άλλοι βασικοί δείκτες">{STRIP.map((id) => <Figure key={id} id={id} />)}</section>
        <Versus />
        <IndicatorTable />
      </div>
    </>
  );
}

/** The whole figure opens the indicator's page. */
function Figure({ id }: { id: string }) {
  const ind = byId(id), { last, spec } = headline(ind);
  return (
    <div className="fig">
      <h2>{ind.short}</h2>
      <p className="fig-note">{ind.counts && `${ind.counts}, `}{lowerFirst(spec.label)}</p>
      <p className="fig-value">{last ? <>{num(last.v, spec.decimals)}{spec.unit === "percent" && <small>%</small>}</> : "–"}</p>
      <p className="fig-delta"><Delta ind={ind} /></p>
      <p className="fig-note">{last ? when(last.p, spec) : "Μη διαθέσιμο"}</p>
      <a className="say-go" href={href(slug(id))} aria-label={`Δες περισσότερα: ${ind.name}`}>Δες περισσότερα</a>
    </div>
  );
}

function LeadChart({ id }: { id: string }) {
  const ind = byId(id), spec = ind.views[0], x = pair(id), worse = lags(ind, spec);
  const input = useMemo<ChartInput>(() => ({ ind, spec, geos: ["EL", "EA"], years: 0, notes: true }), [ind, spec]);
  return (
    <figure className={`main-chart${worse ? " lags" : ""}`}>
      <figcaption>
        <div><h2>{ind.title}</h2><p>{ind.name}, {spec.note}</p></div>
        <p className="keys"><GreeceKey worse={worse} /><span><i className="key key-EA" />Ευρωζώνη</span>{ind.refLine && <span className="ref-key"><i className="key" />{ind.refLine.label}</span>}</p>
      </figcaption>
      <ChartCanvas input={input} className="main-canvas" label={x ? `${ind.name}, ${period(x.p, true)}: Ελλάδα ${x.f(x.el)}, Ευρωζώνη ${x.f(x.ea)}. Οι τιμές υπάρχουν στον πίνακα δεικτών.` : ind.name} />
      <div className="main-foot">
        <p>Πηγή: <a href={info(id)?.source_url} target="_blank" rel="noreferrer">Eurostat</a>{ind.views.length > 1 ? ", υπολογισμοί MoneyMinority" : ""}. {x && `Τελευταία παρατήρηση: ${period(x.p, true)}.`}</p>
        <a className="explore" href={href(slug(id))}>Εξερεύνησε τον δείκτη →</a>
      </div>
    </figure>
  );
}
