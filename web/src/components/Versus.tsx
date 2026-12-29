/** Greece next to the euro area, or to another country, on one scale. */
import { useMemo, useState } from "react";
import { FIRST, geoName } from "../lib/countries";
import { info, series, type Geo } from "../lib/data";
import { num, signed, value, when } from "../lib/format";
import { byId, slug } from "../lib/indicators";
import { href, useStored } from "../lib/navigation";
import { longUnit } from "./Figures";
import { isWorse } from "../lib/standing";
import { GreeceKey, WORSE } from "./GreeceKey";
import { Tip } from "./Tip";

/** Latest period that both have, so the comparison is like for like. */
export function pair(id: string, other: Geo = "EA") {
  const ind = byId(id), spec = ind.views[0], f = (x: number) => (spec.unit === "pp" ? num(x, spec.decimals) : value(x, spec.unit, spec.decimals));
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

/** Only indicators that are not in the statements or in the figures above, so that the overview shows each number once. */
const VERSUS = ["real_income", "household_saving_rate", "youth_unemployment_rate", "current_account", "bond_spread"];
/** Countries with a value in at least two rows. The missing ones are named below the plot. */
export const comparable = () => [...new Set(VERSUS.flatMap((id) => Object.keys(info(id)?.comparison?.values ?? {})))].filter((g) => g !== "EL" && g !== "EA" && VERSUS.filter((id) => pair(id, g)).length > 1)
  .sort((a, b) => (FIRST.indexOf(a) + 1 || 99) - (FIRST.indexOf(b) + 1 || 99) || geoName(a).localeCompare(geoName(b), "el"));

/** One row of the plot. Both values are in percent or percentage points, so all rows can share one axis. */
export interface Gap { id: string; name: string; href?: string; note: string; el: number; other: number; decimals: number; show: (v: number) => string; /** Unit of the difference. */ unit: (n: number) => string; /** Greece is the worse one: drawn in red. */ worse: boolean }

/** Blue, red or both, whichever the rows use. */
export const VersusKeys = ({ rows, name }: { rows: Gap[]; name: string }) => (
  <p className="versus-keys" aria-hidden="true">
    {[false, true].filter((w) => rows.some((r) => r.worse === w)).map((w) => <GreeceKey key={String(w)} worse={w} mark="dot dot-EL" />)}
    <span><i className="dot dot-EA" />{name}</span>
  </p>
);

/** Dumbbell plot: Greece is the filled dot, the other area the hollow one. */
export function Dumbbell({ rows, name }: { rows: Gap[]; name: string }) {
  const [hover, setHover] = useState("");
  const all = rows.flatMap((r) => [r.el, r.other]), top = Math.max(...all);
  const step = top - Math.min(0, ...all) > 40 ? 10 : 5, lo = Math.floor(Math.min(0, ...all) / step) * step, hi = Math.ceil(top / step) * step;
  const X = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const ticks = Array.from({ length: (hi - lo) / step + 1 }, (_, i) => lo + i * step);
  return (
    <div className="db" role="table" aria-label={`Σύγκριση: Ελλάδα και ${name}`}>
      <div className="db-row db-top" role="row"><span role="columnheader">Δείκτης</span><span role="columnheader">Διαφορά</span><span className="db-val" role="columnheader">Ελλάδα</span><span className="db-val" role="columnheader">{name}</span></div>
      {rows.map((r) => {
        const gap = Number((r.el - r.other).toFixed(r.decimals));
        return (
          <div className={`db-row${hover === r.id ? " is-hover" : ""}${r.worse ? " lags" : ""}`} role="row" key={r.id} onPointerEnter={() => setHover(r.id)} onPointerLeave={() => setHover("")}>
            <span className="db-name" role="rowheader">{r.href ? <a href={r.href}>{r.name}</a> : r.name}<small>{r.note}</small></span>
            <span className="db-plot" role="cell">
              {ticks.map((t) => <i key={t} className={t === 0 ? "db-grid db-zero" : "db-grid"} style={{ left: `${X(t)}%` }} />)}
              <i className="db-line" style={{ left: `${X(Math.min(r.el, r.other))}%`, width: `${Math.abs(X(r.el) - X(r.other))}%` }} />
              <i className="dot dot-EA" style={{ left: `${X(r.other)}%` }} /><i className="dot dot-EL" style={{ left: `${X(r.el)}%` }} />
              <span className="db-tip" style={{ left: `${X((r.el + r.other) / 2)}%`, width: `max(44px, calc(${Math.abs(X(r.el) - X(r.other))}% + 28px))` }}>
                <Tip label={`Διαφορά: ${r.name}`} tip={<>
                  <span className="tip-row"><span>Ελλάδα</span><b>{r.show(r.el)}</b></span><span className="tip-row"><span>{name}</span><b>{r.show(r.other)}</b></span>
                  <span className="tip-row"><span>Διαφορά</span><b>{signed(gap, r.decimals)} {r.unit(gap)}</b></span>
                  {r.worse && <span className="tip-note">Η Ελλάδα είναι {WORSE}.</span>}</>}><span className="db-hit" /></Tip>
              </span>
            </span>
            <span className="db-val" role="cell">{r.show(r.el)}{r.worse && <span className="sr-only">, {WORSE}</span>}</span>
            <span className="db-val db-ea" role="cell">{r.show(r.other)}</span>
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
  const rows = VERSUS.map((id) => pair(id, other)).filter((r) => r != null);
  const gaps: Gap[] = rows.map((r) => ({ id: r.ind.id, name: r.ind.name, href: href(slug(r.ind.id)), el: r.el, other: r.ea, decimals: r.spec.decimals, show: r.f, unit: (n) => longUnit(r.ind, n),
    worse: isWorse(r.el, r.ea, r.ind.better, r.spec.decimals), note: `${r.ind.counts ? `${r.ind.counts}, ` : ""}${r.spec.growth ? "σε σχέση με πέρυσι, " : ""}${when(r.p, r.spec)}` }));
  const empty = VERSUS.filter((id) => !rows.some((r) => r.ind.id === id) && !(id === "bond_spread" && other === "DE")).map((id) => byId(id).name);
  const option = (g: string) => <option key={g} value={g}>{geoName(g)}</option>;
  const rest = list.filter((g) => !FIRST.includes(g));
  return (
    <section className={`versus${ea ? "" : " versus-country"}`}>
      <h2>Ελλάδα και {list.length > 0
        ? <span className="versus-with">{name}<select aria-label="Σύγκριση της Ελλάδας με" value={other} onChange={(e) => setOther(e.target.value)}><option value="EA">Ευρωζώνη</option>{list.filter((g) => FIRST.includes(g)).map(option)}<optgroup label="Όλες οι άλλες">{rest.map(option)}</optgroup></select></span>
        : name}</h2>
      <p className="versus-sub">{ea ? "Όσο πιο μακριά βρίσκονται οι δύο τελείες, τόσο περισσότερο διαφέρουμε από τον μέσο όρο της Ευρωζώνης." : "Όσο πιο μακριά βρίσκονται οι δύο τελείες, τόσο μεγαλύτερη είναι η διαφορά. Διαφορές στους ορισμούς αναφέρονται στη σελίδα κάθε δείκτη."}</p>
      <VersusKeys rows={gaps} name={name} />
      <Dumbbell name={name} rows={gaps} />
      {empty.length > 0 && <p className="db-none">{name}, χωρίς στοιχεία: {empty.join(", ")}.</p>}
      {other === "DE" && <p className="db-none">Το spread μετριέται από τη Γερμανία, γι' αυτό δεν εμφανίζεται.</p>}
    </section>
  );
}
