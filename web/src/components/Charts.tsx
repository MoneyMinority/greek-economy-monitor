/** Every indicator as a chart, by topic, with one time range for all of them. */
import { useEffect, useMemo, useState } from "react";
import type { ChartInput, Shade } from "../lib/chart-data";
import { info, isLoaded, load, series, type Geo } from "../lib/data";
import { figure, lowerFirst, when } from "../lib/format";
import { chartView, GROUPS, INDICATORS, slug, titleOf, type Indicator } from "../lib/indicators";
import { useStored } from "../lib/navigation";
import { ChartCanvas, LoadFailed } from "./ChartCanvas";
import { headline } from "./Figures";
import { Ranges } from "./Ranges";

const HEIGHT = 250, BOTH: Geo[] = ["EL", "EA"];
const available = INDICATORS.filter((i) => info(i.id)).length;
/** Name of the tab. The number follows the data. */
export const CHARTS_NAME = `${available} Δείκτες`;
export function Charts() {
  const [years, setYears] = useStored("charts-years", 10);
  return (
    <div className="wrap charts">
      <h1>{CHARTS_NAME}</h1>
      <p className="lede">Εξερεύνησε την πορεία κάθε δείκτη και σύγκρινε την Ελλάδα με την Ευρωζώνη.</p>
      <div className="charts-bar">
        <Ranges years={[5, 10, 20, 0]} value={years} onChange={setYears} />
        <p className="keys"><span><i className="key key-EL" />Ελλάδα</span><span><i className="key key-EA" />Ευρωζώνη</span></p>
      </div>
      {GROUPS.map((g) => (
        <section key={g.id} className="eco-group" aria-labelledby={`g-${g.id}`}>
          <h2 id={`g-${g.id}`}>{g.name}</h2>
          <div className="eco-grid">{INDICATORS.filter((i) => i.group === g.id).map((i) => <Tile key={i.id} ind={i} years={years} />)}</div>
        </section>
      ))}
    </div>
  );
}

/** `children` go under the chart. */
export function Tile({ ind, years, geos = BOTH, shades, children }: { ind: Indicator; years: number; geos?: Geo[]; shades?: Shade[]; children?: React.ReactNode }) {
  const { last, spec: now } = headline(ind), spec = chartView(ind);
  // The page itself brings 20 years; only "all" needs the full file.
  const [ready, setReady] = useState(isLoaded(ind.id)), [failed, setFailed] = useState(false);
  const wait = years === 0 && !ready;
  useEffect(() => {
    if (!wait || failed || !info(ind.id)) return;
    let live = true;
    load(ind.id).then(() => live && setReady(true), () => live && setFailed(true));
    return () => { live = false; };
  }, [wait, failed]);
  const input = useMemo<ChartInput>(() => ({ ind, spec, geos: geos.filter((g) => series(ind.id, g, spec.view).length), years: wait ? 20 : years, shades }), [ind, spec, years, wait, geos, shades]);
  const open = (e: React.MouseEvent) => { if (!(e.target as Element).closest("a, button")) (e.currentTarget.querySelector("a") as HTMLElement).click(); };
  return (
    <article className="tile" onClick={open}>
      <h3><a href={`#${slug(ind.id)}`}>{titleOf(ind, spec)}</a></h3>
      <p>{ind.name}, {spec.note}{ind.refLine && `. Διακεκομμένη: ${lowerFirst(ind.refLine.label)}`}</p>
      {!info(ind.id) || !last ? <div className="state">Μη διαθέσιμο</div>
        : wait && failed ? <LoadFailed retry={() => setFailed(false)} height={HEIGHT} />
          : <ChartCanvas input={input} className="tile-canvas" height={HEIGHT} label={`${ind.name}, ${when(last.p, now, true)}: ${figure(last.v, now)}.`} />}
      {last && <p className="tile-last"><strong>{figure(last.v, now)}</strong> {spec !== now && "σε σχέση με πέρυσι, "}{when(last.p, now, true)}<span className="tile-go" aria-hidden="true">Πλήρες διάγραμμα →</span></p>}
      {children}
    </article>
  );
}
