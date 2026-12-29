/** Every indicator as a chart, by topic. */
import { useMemo } from "react";
import type { ChartInput } from "../lib/chart-data";
import { info, series, type Geo } from "../lib/data";
import { lowerFirst, period, value } from "../lib/format";
import { GROUPS, INDICATORS, slug, type Indicator } from "../lib/indicators";
import { ChartCanvas } from "./ChartCanvas";
import { headline } from "./Figures";

export function Economy() {
  return (
    <div className="wrap economy">
      <h1>Ελληνική οικονομία</h1>
      <p className="band-sub">Οι 15 δείκτες σε διαγράμματα, για τα τελευταία 10 έτη. Πάτησε έναν για όλο το ιστορικό.</p>
      <p className="band-keys"><span><i className="key key-EL" />Ελλάδα</span><span><i className="key key-EA" />Ευρωζώνη</span></p>
      {GROUPS.map((g) => (
        <section key={g.id} className="eco-group" aria-labelledby={`g-${g.id}`}>
          <h2 id={`g-${g.id}`}>{g.name}</h2>
          <div className="eco-grid">{INDICATORS.filter((i) => i.group === g.id).map((i) => <Tile key={i.id} ind={i} />)}</div>
        </section>
      ))}
    </div>
  );
}

function Tile({ ind }: { ind: Indicator }) {
  const { last, spec } = headline(ind);
  const input = useMemo<ChartInput>(() => ({ ind, spec, geos: (["EL", "EA"] as Geo[]).filter((g) => series(ind.id, g, spec.view).length), years: 10 }), [ind, spec]);
  return (
    <article className="tile">
      <h3><a href={`#${slug(ind.id)}`}>{ind.title}</a></h3>
      <p>{ind.name}, {spec.note}{ind.refLine && `. Διακεκομμένη: ${lowerFirst(ind.refLine.label)}`}</p>
      {info(ind.id) && last ? <>
        <ChartCanvas input={input} className="tile-canvas" height={250} label={`${ind.name}, ${period(last.p, true)}: ${value(last.v, spec.unit, spec.decimals)}. Τελευταία 10 έτη.`} />
        <p className="tile-last"><strong>{value(last.v, spec.unit, spec.decimals)}</strong> {period(last.p, true)}</p>
      </> : <div className="state">Μη διαθέσιμο</div>}
    </article>
  );
}
