/** Greece next to the euro area, or to another country, on one scale. */
import { useMemo, useState } from "react";
import { FIRST, geoName } from "../lib/countries";
import { info, series, type Geo } from "../lib/data";
import { num, signed, value, when } from "../lib/format";
import { byId, slug } from "../lib/indicators";
import { useStored } from "../lib/navigation";
import { longUnit } from "./Figures";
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

/** Dumbbell plot: every row is a percentage, so all rows can share one axis. */
export function Versus() {
  const [chosen, setOther] = useStored<Geo>("versus", "EA");
  const list = useMemo(comparable, []), other = list.includes(chosen) ? chosen : "EA", name = geoName(other), ea = other === "EA";
  const [hover, setHover] = useState("");
  const rows = VERSUS.map((id) => pair(id, other)).filter((r) => r != null);
  const empty = VERSUS.filter((id) => !rows.some((r) => r.ind.id === id) && !(id === "bond_spread" && other === "DE")).map((id) => byId(id).name);
  const all = rows.flatMap((r) => [r.el, r.ea]);
  const step = 5, lo = Math.floor(Math.min(0, ...all) / step) * step, hi = Math.ceil(Math.max(...all) / step) * step;
  const X = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const ticks = Array.from({ length: (hi - lo) / step + 1 }, (_, i) => lo + i * step);
  const option = (g: string) => <option key={g} value={g}>{geoName(g)}</option>;
  const rest = list.filter((g) => !FIRST.includes(g));
  return (
    <section className={`versus${ea ? "" : " versus-country"}`}>
      <h2>Ελλάδα και {list.length > 0
        ? <span className="versus-with">{name}<select aria-label="Σύγκριση της Ελλάδας με" value={other} onChange={(e) => setOther(e.target.value)}><option value="EA">Ευρωζώνη</option>{list.filter((g) => FIRST.includes(g)).map(option)}<optgroup label="Όλες οι άλλες">{rest.map(option)}</optgroup></select></span>
        : name}</h2>
      <p className="versus-sub">{ea ? "Όσο πιο μακριά βρίσκονται οι δύο τελείες, τόσο περισσότερο διαφέρουμε από τον μέσο όρο της Ευρωζώνης." : "Όσο πιο μακριά βρίσκονται οι δύο τελείες, τόσο μεγαλύτερη είναι η διαφορά. Διαφορές στους ορισμούς αναφέρονται στη σελίδα κάθε δείκτη."}</p>
      <p className="versus-keys" aria-hidden="true"><span><i className="dot dot-EL" />Ελλάδα</span><span><i className="dot dot-EA" />{name}</span></p>
      <div className="db" role="table" aria-label={`Σύγκριση: Ελλάδα και ${name}`}>
        <div className="db-row db-top" role="row"><span role="columnheader">Δείκτης</span><span role="columnheader">Διαφορά</span><span className="db-val" role="columnheader">Ελλάδα</span><span className="db-val" role="columnheader">{name}</span></div>
        {rows.map((r) => {
          const gap = Number((r.el - r.ea).toFixed(r.spec.decimals));
          return (
            <div className={`db-row${hover === r.ind.id ? " is-hover" : ""}`} role="row" key={r.ind.id} onPointerEnter={() => setHover(r.ind.id)} onPointerLeave={() => setHover("")}>
              <span className="db-name" role="rowheader"><a href={`#${slug(r.ind.id)}`}>{r.ind.name}</a><small>{r.ind.counts && `${r.ind.counts}, `}{r.spec.growth && "σε σχέση με πέρυσι, "}{when(r.p, r.spec)}</small></span>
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
        <div className="db-row db-axis" aria-hidden="true"><span /><span className="db-plot">{ticks.map((t) => <i key={t} style={{ left: `${X(t)}%` }}>{num(t, 0)}%</i>)}</span><span className="db-val">Ελλάδα</span><span className="db-val db-ea">{name}</span></div>
      </div>
      {empty.length > 0 && <p className="db-none">{name}, χωρίς στοιχεία: {empty.join(", ")}.</p>}
      {other === "DE" && <p className="db-none">Το spread μετριέται από τη Γερμανία, γι' αυτό δεν εμφανίζεται.</p>}
    </section>
  );
}
