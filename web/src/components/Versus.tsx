/** Greece next to the euro area, or to another country, on one scale. */
import { useId, useMemo, useRef, useState, type ReactNode } from "react";
import { judge, TONE_WORDS, type Interpretation, type Tone } from "../lib/comparison";
import { FIRST, geoName } from "../lib/countries";
import { info, series, type Geo } from "../lib/data";
import { figure, num, signed, value, when } from "../lib/format";
import { hardship, HARDSHIPS } from "../lib/households";
import { byId, slug } from "../lib/indicators";
import { href, useStored } from "../lib/navigation";
import { track } from "../lib/visits";
import { Tip } from "./Tip";

/** Latest period that both have, so the comparison is like for like. */
export function pair(id: string, other: Geo = "EA") {
  const ind = byId(id), spec = ind.views[0], f = (x: number) => (spec.unit === "pp" ? num(x, spec.decimals) : value(x, spec.unit, spec.decimals));
  const r = (x: number) => Number(x.toFixed(spec.decimals));
  if (other !== "EA") {
    const c = info(id)?.comparison, own = c?.shared?.[other];
    if (own) return { ind, spec, p: own.period, el: r(own.el), ea: r(own.other), f };
    return c?.values.EL != null && c.values[other] != null ? { ind, spec, p: c.period, el: r(c.values.EL), ea: r(c.values[other]), f } : null;
  }
  const h = info(id)?.headline_values;
  if (h?.EL && h.EA && h.EL.period === h.EA.period) return { ind, spec, p: h.EL.period, el: h.EL.value, ea: h.EA.value, f };
  const [el, ea] = (["EL", "EA"] as Geo[]).map((g) => new Map(series(id, g, spec.view).filter((p) => p.v != null).map((p) => [p.p, p.v!])));
  const p = [...el.keys()].filter((k) => ea.has(k)).at(-1);
  if (!p) return null;
  return { ind, spec, p, el: r(el.get(p)!), ea: r(ea.get(p)!), f };
}

/** The rows and their order are the owner's choice, whatever they say about Greece. The last two come from the households page. */
export const VERSUS: { id: string; note: string; tone?: Interpretation }[] = [
  { id: "youth_unemployment_rate", note: "% όσων είναι 15\u2060–\u206024 ετών και εργάζονται ή ψάχνουν δουλειά" },
  { id: "employment", note: "αριθμός απασχολουμένων, σε σχέση με πέρυσι" },
  { id: "poverty_risk", note: "% του πληθυσμού (AROPE)" },
  { id: "unexpected_expense", note: "% του πληθυσμού", tone: "lower_is_favorable" },
  { id: "housing_overburden", note: "% του πληθυσμού με κόστος πάνω από το 40% του διαθέσιμου εισοδήματος", tone: "lower_is_favorable" },
];
const SHARE = byId("poverty_risk").views[0]; // the same unit and survey

/** One row next to an area: the newest period and definition that both have. `other` is null when there is none, and the Greek value stands alone. */
export function versusRow({ id, note, tone }: (typeof VERSUS)[number], geo: Geo): Gap | null {
  const share = hardship?.indicators[id], ind = share ? undefined : byId(id), spec = ind?.views[0] ?? SHARE;
  const s = share?.comparison[geo], x = share ? s && { p: s.period, el: s.el, ea: s.other } : pair(id, geo);
  const h = share ? { period: hardship!.year, value: share.values.EL?.[hardship!.year] } : info(id)?.headline_values.EL;
  if (!x && h?.value == null) return null;
  return { id, name: ind?.name ?? HARDSHIPS.find((h) => h.id === id)!.name, href: ind ? href(slug(id)) : href("households", "hardship"), el: x ? x.el : h!.value!, other: x ? x.ea : null, decimals: spec.decimals,
    show: (v) => figure(v, spec), unit: (n) => (Math.abs(n) === 1 ? "ποσοστιαία μονάδα" : "ποσοστιαίες μονάδες"),
    tone: x ? judge(tone ?? ind?.comparison, x.el, x.ea) : undefined, note: `${note}, ${when(x ? x.p : h!.period, spec)}` };
}
/** Countries with a value in at least two rows. The other rows say that there is nothing to compare. */
export const comparable = () => [...new Set(VERSUS.flatMap(({ id }) => Object.keys(hardship?.indicators[id]?.comparison ?? info(id)?.comparison?.values ?? {})))]
  .filter((g) => g !== "EL" && g !== "EA" && VERSUS.filter((v) => versusRow(v, g)?.other != null).length > 1)
  .sort((a, b) => (FIRST.indexOf(a) + 1 || 99) - (FIRST.indexOf(b) + 1 || 99) || geoName(a).localeCompare(geoName(b), "el"));

/** One row of the plot. Both values are in percent or percentage points, so all rows can share one axis. */
export interface Gap { id: string; name: string; href?: string; note: string; el: number; /** Null when there is no value for the same period and definition. */ other: number | null; decimals: number; show: (v: number) => string; /** Unit of the difference. */ unit: (n: number) => string; /** What the difference means for Greece: colours the line and is said in the explanation. */ tone?: Tone }

/** Dumbbell plot: Greece is the filled dot, the other area the hollow one. */
export function Dumbbell({ rows, name, detail }: { rows: Gap[]; name: string; /** What a row opens below it. One at a time, all closed at first. */ detail?: (id: string) => ReactNode }) {
  const [hover, setHover] = useState(""), [open, setOpen] = useState(""), seen = useRef(new Set<string>()), uid = useId();
  const toggle = (id: string) => { seen.current.add(id); setOpen(open === id ? "" : id); };
  const all = rows.flatMap((r) => (r.other == null ? [] : [r.el, r.other])), top = Math.max(...all);
  const step = top - Math.min(0, ...all) > 40 ? 10 : 5, lo = Math.floor(Math.min(0, ...all) / step) * step, hi = Math.ceil(top / step) * step;
  const X = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const ticks = Array.from({ length: (hi - lo) / step + 1 }, (_, i) => lo + i * step);
  return (
    <div className={detail ? "db db-opens" : "db"} role="table" aria-label={`Σύγκριση: Ελλάδα και ${name}`}>
      <div className="db-row db-top" role="row"><span role="columnheader">Δείκτης</span><span role="columnheader">Διαφορά</span><span className="db-val" role="columnheader">Ελλάδα</span><span className="db-val" role="columnheader">{name}</span></div>
      {rows.map((r) => {
        if (r.other == null) return (
          <div className="db-row db-empty" role="row" key={r.id}>
            <span className="db-name" role="rowheader">{r.href ? <a href={r.href}>{r.name}</a> : r.name}<small>{r.note}</small></span>
            <span className="db-plot" role="cell">Μη διαθέσιμο</span>
            <span className="db-val" role="cell">{r.show(r.el)}</span><span className="db-val db-ea" role="cell">–</span>
          </div>
        );
        const other = r.other, gap = Number((r.el - other).toFixed(r.decimals));
        return (
          <div className={`db-item${open === r.id ? " is-open" : ""}`} role="rowgroup" key={r.id}
            onTransitionEnd={(e) => { if (open === r.id && e.propertyName === "grid-template-rows") e.currentTarget.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }}>
          <div className={`db-row${hover === r.id ? " is-hover" : ""}${Math.abs(X(r.el) - X(other)) < 2.5 ? " db-near" : ""}`} role="row" onPointerEnter={() => setHover(r.id)} onPointerLeave={() => setHover("")}
            // On a phone a tap on the line between the dots gives the difference, as on the overview; the rest of the row opens it.
            onClick={detail && ((e) => { if (!(e.nativeEvent as PointerEvent).pointerType?.match(/touch|pen/) || !(e.target as Element).closest(".db-tip")) toggle(r.id); })}>
            <span className="db-name" role="rowheader">{r.href ? <a href={r.href}>{r.name}</a> : detail
              ? <button type="button" aria-expanded={open === r.id} aria-controls={`${uid}-${r.id}`} onClick={(e) => { e.stopPropagation(); toggle(r.id); }}>{r.name}</button> : r.name}<small>{r.note}</small></span>
            <span className="db-plot" role="cell">
              {ticks.map((t) => <i key={t} className={t === 0 ? "db-grid db-zero" : "db-grid"} style={{ left: `${X(t)}%` }} />)}
              <i className={`db-line${r.tone ? ` db-${r.tone}` : ""}`} style={{ left: `${X(Math.min(r.el, other))}%`, width: `${Math.abs(X(r.el) - X(other))}%` }} />
              <i className="dot dot-EA" style={{ left: `${X(other)}%` }} /><i className="dot dot-EL" style={{ left: `${X(r.el)}%` }} />
              <span className="db-tip" style={{ left: `${X((r.el + other) / 2)}%`, width: `max(44px, calc(${Math.abs(X(r.el) - X(other))}% + 28px))` }}>
                <Tip label={`Διαφορά: ${r.name}`} tip={<>
                  <span className="tip-row"><span>Ελλάδα</span><b>{r.show(r.el)}</b></span><span className="tip-row"><span>{name}</span><b>{r.show(other)}</b></span>
                  <span className="tip-row"><span>Διαφορά</span><b>{signed(gap, r.decimals)} {r.unit(gap)}</b></span>
                  {r.tone && <span className="tip-note">{TONE_WORDS[r.tone]}</span>}</>}><span className="db-hit" /></Tip>
              </span>
            </span>
            <span className="db-val" role="cell">{r.show(r.el)}</span>
            <span className="db-val db-ea" role="cell">{r.show(other)}</span>
            {detail && <i className="db-arrow" aria-hidden="true" />}
          </div>
          {detail && <div className="db-more" id={`${uid}-${r.id}`} role="row" inert={open !== r.id}><div role="cell">{seen.current.has(r.id) && detail(r.id)}</div></div>}
          </div>
        );
      })}
      <div className="db-row db-axis" aria-hidden="true"><span /><span className="db-plot">{ticks.map((t) => <i key={t} style={{ left: `${X(t)}%` }}>{num(t, 0)}%</i>)}</span><span className="db-val">Ελλάδα</span><span className="db-val db-ea">{name}</span></div>
    </div>
  );
}

export function Versus() {
  const [chosen, setOther] = useStored<Geo>("versus", "EA");
  const list = useMemo(comparable, []), other = list.includes(chosen) ? chosen : "EA", name = geoName(other), ea = other === "EA";
  const rows = VERSUS.flatMap((v) => versusRow(v, other) ?? []);
  const option = (g: string) => <option key={g} value={g}>{geoName(g)}</option>;
  const rest = list.filter((g) => !FIRST.includes(g));
  return (
    <section className={`versus${ea ? "" : " versus-country"}`} aria-labelledby="ov-versus">
      <div className="versus-head"><h2 id="ov-versus">Ελλάδα και {list.length > 0
        ? <span className="versus-with">{name}<select aria-label="Σύγκριση της Ελλάδας με" value={other} onChange={(e) => { setOther(e.target.value); track("compare_country", { country: e.target.value }); }}><option value="EA">Ευρωζώνη</option>{list.filter((g) => FIRST.includes(g)).map(option)}<optgroup label="Όλες οι άλλες">{rest.map(option)}</optgroup></select></span>
        : name}</h2>
        <Tip label="Πώς διαβάζεται το διάγραμμα;" tip={<>
          <span>Κάθε τελεία αντιστοιχεί στην τιμή ενός δείκτη. Η γραμμή δείχνει τη διαφορά μεταξύ της Ελλάδας και της επιλεγμένης χώρας ή περιοχής.</span>
          <span className="tip-note">Το πράσινο υποδηλώνει ευνοϊκότερη επίδοση της Ελλάδας, το κόκκινο δυσμενέστερη και το γκρι ουδέτερη σύγκριση, ανάλογα με τον συγκεκριμένο δείκτη.</span>
          {!ea && <span className="tip-note">Διαφορές στους ορισμούς αναφέρονται στη σελίδα κάθε δείκτη.</span>}
        </>} /></div>
      <p className="versus-keys" aria-hidden="true"><span><i className="dot dot-EL" />Ελλάδα</span><span><i className="dot dot-EA" />{name}</span></p>
      <Dumbbell name={name} rows={rows} />
      <div className="main-foot">
        <p>Πηγή: Eurostat. Κάθε γραμμή έχει τη δική της περίοδο και μέτρηση.</p>
        <a className="explore" href={href("charts", ea ? { view: "charts" } : { view: "table", countries: `EL,EA,${other}` })}>Σύγκρινε περισσότερους δείκτες →</a>
      </div>
    </section>
  );
}
