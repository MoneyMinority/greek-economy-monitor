/** Overview: three figures that drive one chart, the comparison, the table. */
import { useEffect, useMemo, useRef, useState } from "react";
import type { ChartInput } from "../lib/chart-data";
import { FIRST, geoName } from "../lib/countries";
import { info, series, updatedAt, type Geo } from "../lib/data";
import { figure, num, period, signed, value } from "../lib/format";
import { byId, slug } from "../lib/indicators";
import { useStored } from "../lib/navigation";
import { ChartCanvas } from "./ChartCanvas";
import { longUnit } from "./Figures";
import { IndicatorTable } from "./IndicatorTable";
import { Ranges } from "./Ranges";
import { Tip } from "./Tip";

/** Latest period that both have, so the comparison is like for like. */
export function pair(id: string, other: Geo = "EA") {
  const ind = byId(id), spec = ind.views[0], f = (x: number) => value(x, spec.unit, spec.decimals);
  const r = (x: number) => Number(x.toFixed(spec.decimals));
  if (other !== "EA") {
    const c = info(id)?.comparison;
    return c?.values.EL != null && c.values[other] != null ? { ind, spec, p: c.period, el: r(c.values.EL), ea: r(c.values[other]), f } : null;
  }
  const h = info(id)?.headline_values;
  if (h?.EL && h.EA && h.EL.period === h.EA.period) return { ind, spec, p: h.EL.period, el: h.EL.value, ea: h.EA.value, f };
  const [el, ea] = (["EL", "EA"] as Geo[]).map((g) => new Map(series(id, g, spec.view).filter((p) => p.v != null).map((p) => [p.p, p.v!])));
  const p = [...el.keys()].filter((k) => ea.has(k)).at(-1);
  if (!p) return null;
  return { ind, spec, p, el: r(el.get(p)!), ea: r(ea.get(p)!), f };
}

export const LEADS: { id: string; basis: string; tip: string }[] = [
  { id: "real_gdp", basis: "ετήσια μεταβολή", tip: "Πόσο άλλαξε η παραγωγή της χώρας σε σχέση με το ίδιο τρίμηνο του προηγούμενου έτους, χωρίς την επίδραση των τιμών." },
  { id: "unemployment_rate", basis: "του εργατικού δυναμικού", tip: "Πόσοι δεν έχουν δουλειά και ψάχνουν, ως ποσοστό όσων εργάζονται ή ψάχνουν. Δεν είναι ποσοστό όλου του πληθυσμού." },
  { id: "hicp_inflation", basis: "ετήσια μεταβολή τιμών", tip: "Πόσο άλλαξαν οι τιμές καταναλωτή σε σχέση με τον ίδιο μήνα του προηγούμενου έτους." },
];

export function Overview() {
  const [lead, setLead] = useStored("lead", 0);
  const chart = useRef<HTMLDivElement>(null), picked = useRef(false);
  // After a click, bring the chart into view if it is below the fold.
  useEffect(() => { if (picked.current) chart.current!.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [lead]);
  return (
    <div className="wrap overview">
      <h1>Η ελληνική οικονομία με μια ματιά</h1>
      <p className="lede">Εξερεύνησε τους σημαντικότερους οικονομικούς δείκτες της Ελλάδας και σύγκρινε την πορεία τους με την υπόλοιπη Ευρώπη.</p>
      <p className="updated"><span>Τελευταία ενημέρωση {period(updatedAt, true)} <Tip label="Τι δείχνει αυτή η ημερομηνία;" tip="Πότε πήραμε τελευταία φορά στοιχεία από τις πηγές. Κάθε αριθμός αφορά τη δική του περίοδο, που γράφεται δίπλα του." /></span><span>Eurostat</span><span>ΕΚΤ</span><a href="#methodology">Μεθοδολογία</a></p>
      <div className="leads" role="group" aria-label="Διάλεξε δείκτη για το διάγραμμα">
        {LEADS.map((l, i) => <Lead key={l.id} {...l} on={i === lead} pick={() => { picked.current = true; setLead(i); }} />)}
      </div>
      <div ref={chart} className="lead-chart"><LeadChart id={LEADS[lead].id} /></div>
      <Versus />
      <IndicatorTable />
    </div>
  );
}

function Lead({ id, basis, tip, on, pick }: (typeof LEADS)[number] & { on: boolean; pick: () => void }) {
  const ind = byId(id), spec = ind.views[0], h = info(id)?.headline_values, x = pair(id);
  return (
    <div className={`lead${on ? " is-on" : ""}`}>
      <p className="lead-name"><button type="button" aria-pressed={on} onClick={pick}>{ind.short}</button> <Tip label={`Τι είναι: ${ind.short}`} tip={tip} /></p>
      <p className="lead-value">{h?.EL ? figure(h.EL.value, spec) : "–"}</p>
      <p className="lead-basis">{basis}<span>{h?.EL ? period(h.EL.period, true) : "Μη διαθέσιμο"}</span></p>
      {x && <p className="lead-ea">Ευρωζώνη <b>{x.f(x.ea)}</b>{x.p !== h?.EL?.period && `, ${period(x.p)}`}</p>}
      <svg className="lead-go" viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path d="M2 12l4-5 3 3 5-7" fill="none" stroke="currentColor" strokeWidth="1.75" /></svg>
    </div>
  );
}

function LeadChart({ id }: { id: string }) {
  const [years, setYears] = useStored("home-years", 10);
  const ind = byId(id), spec = ind.views[0], x = pair(id);
  const input = useMemo<ChartInput>(() => ({ ind, spec, geos: ["EL", "EA"], years, notes: true }), [ind, spec, years]);
  return (
    <figure className="main-chart">
      <figcaption>
        <h2>{ind.title}</h2>
        <p>{ind.name}, {spec.note}</p>
      </figcaption>
      <div className="main-bar">
        <Ranges years={[1, 5, 10, 20, 0]} value={years} onChange={setYears} />
        <p className="keys"><span><i className="key key-EL" />Ελλάδα</span><span><i className="key key-EA" />Ευρωζώνη</span>{ind.refLine && <span className="ref-key"><i className="key" />{ind.refLine.label}</span>}</p>
      </div>
      <ChartCanvas input={input} className="main-canvas" label={x ? `${ind.name}, ${period(x.p, true)}: Ελλάδα ${x.f(x.el)}, Ευρωζώνη ${x.f(x.ea)}. Οι τιμές υπάρχουν στον πίνακα δεικτών.` : ind.name} />
      <div className="main-foot">
        <p>Πηγή: <a href={info(id)?.source_url} target="_blank" rel="noreferrer">Eurostat</a>{ind.views.length > 1 ? ", υπολογισμοί MoneyMinority" : ""}. {x && `Τελευταία παρατήρηση: ${period(x.p, true)}.`}</p>
        <a className="explore" href={`#${slug(id)}`}>Εξερεύνησε τον δείκτη →</a>
      </div>
    </figure>
  );
}

const VERSUS = ["real_gdp", "industrial_production", "retail_sales_volume", "unemployment_rate", "youth_unemployment_rate", "hicp_inflation"];
/** Countries with a value in at least all rows but one. A row without a value says so. */
export const comparable = () => Object.keys(info(VERSUS[0])?.comparison?.values ?? {}).filter((g) => g !== "EL" && g !== "EA" && VERSUS.filter((id) => !pair(id, g)).length < 2)
  .sort((a, b) => (FIRST.indexOf(a) + 1 || 99) - (FIRST.indexOf(b) + 1 || 99) || geoName(a).localeCompare(geoName(b), "el"));

/** Dumbbell plot: every row is a percentage, so all rows can share one axis. */
function Versus() {
  const [chosen, setOther] = useStored<Geo>("versus", "EA");
  const list = useMemo(comparable, []), other = list.includes(chosen) ? chosen : "EA", name = geoName(other), ea = other === "EA";
  const [hover, setHover] = useState("");
  const rows = VERSUS.map((id) => pair(id, other)).filter((r) => r != null);
  const empty = VERSUS.filter((id) => !rows.some((r) => r.ind.id === id));
  const all = rows.flatMap((r) => [r.el, r.ea]);
  const step = 5, lo = Math.floor(Math.min(0, ...all) / step) * step, hi = Math.ceil(Math.max(...all) / step) * step;
  const X = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const ticks = Array.from({ length: (hi - lo) / step + 1 }, (_, i) => lo + i * step);
  const option = (g: string) => <option key={g} value={g}>{geoName(g)}</option>;
  const rest = list.filter((g) => !FIRST.includes(g));
  return (
    <section className={`versus${ea ? "" : " versus-country"}`}>
      <div className="versus-head">
        <div>
          <h2>{ea ? "Πώς συγκρίνεται η Ελλάδα με την Ευρωζώνη;" : "Πώς συγκρίνεται η Ελλάδα;"}</h2>
          <p>{ea ? "Κάθε γραμμή συγκρίνει την Ελλάδα με την Ευρωζώνη για την ίδια χρονική περίοδο." : "Κάθε γραμμή αφορά την ίδια χρονική περίοδο. Διαφορές στους ορισμούς αναφέρονται στη σελίδα κάθε δείκτη."}</p>
        </div>
        {list.length > 0 && <label className="versus-with"><span>Ελλάδα σε σύγκριση με</span>
          <select value={other} onChange={(e) => setOther(e.target.value)}><option value="EA">Ευρωζώνη</option>{list.filter((g) => FIRST.includes(g)).map(option)}<optgroup label="Όλες οι άλλες">{rest.map(option)}</optgroup></select></label>}
      </div>
      <div className="db" role="table" aria-label={`Σύγκριση: Ελλάδα και ${name}`}>
        <div className="db-row db-top" role="row"><span role="columnheader">Δείκτης</span><span role="columnheader"><span className="sr-only">Διαφορά</span></span>
          <span className="db-val" role="columnheader"><i className="dot dot-EL" aria-hidden="true" />Ελλάδα</span><span className="db-val" role="columnheader"><i className="dot dot-EA" aria-hidden="true" />{name}</span></div>
        {rows.map((r) => {
          const gap = Number((r.el - r.ea).toFixed(r.spec.decimals));
          return (
            <div className={`db-row${hover === r.ind.id ? " is-hover" : ""}`} role="row" key={r.ind.id} onPointerEnter={() => setHover(r.ind.id)} onPointerLeave={() => setHover("")}>
              <span className="db-name" role="rowheader">{r.ind.name}<small>{r.spec.growth ? "ετήσια μεταβολή, " : ""}{period(r.p)}</small></span>
              <span className="db-plot" role="cell">
                {ticks.map((t) => <i key={t} className={t === 0 ? "db-grid db-zero" : "db-grid"} style={{ left: `${X(t)}%` }} />)}
                <i className="db-line" style={{ left: `${X(Math.min(r.el, r.ea))}%`, width: `${Math.abs(X(r.el) - X(r.ea))}%` }} />
                <i className="dot dot-EA" style={{ left: `${X(r.ea)}%` }} /><i className="dot dot-EL" style={{ left: `${X(r.el)}%` }} />
                <span className="db-tip" style={{ left: `${X((r.el + r.ea) / 2)}%`, width: `max(44px, calc(${Math.abs(X(r.el) - X(r.ea))}% + 28px))` }}>
                  <Tip label={`Διαφορά: ${r.ind.name}`} tip={<>
                    <span className="tip-row"><span>Ελλάδα</span><b>{r.f(r.el)}</b></span><span className="tip-row"><span>{name}</span><b>{r.f(r.ea)}</b></span>
                    <span className="tip-row"><span>Διαφορά</span><b>{signed(gap, r.spec.decimals)} {longUnit(r.ind, gap)}</b></span></>}><span className="db-hit" /></Tip>
                </span>
              </span>
              <span className="db-val" role="cell">{r.f(r.el)}</span>
              <span className="db-val db-ea" role="cell">{r.f(r.ea)}</span>
            </div>
          );
        })}
        {empty.map((id) => <div className="db-row" role="row" key={id}><span className="db-name" role="rowheader">{byId(id).name}</span><span className="muted db-none" role="cell">Δεν υπάρχει τιμή για την ίδια περίοδο.</span><span className="db-val" role="cell">–</span><span className="db-val db-ea" role="cell">–</span></div>)}
        <div className="db-row db-axis" aria-hidden="true"><span /><span className="db-plot">{ticks.map((t) => <i key={t} style={{ left: `${X(t)}%` }}>{num(t, 0)}%</i>)}</span></div>
      </div>
    </section>
  );
}
