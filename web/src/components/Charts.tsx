/** Every indicator as a chart, by topic, with one time range for all of them. */
import { useEffect, useMemo, useState } from "react";
import type { ChartInput } from "../lib/chart-data";
import { info, isLoaded, load, series, sourceName, type Geo } from "../lib/data";
import { figure, lowerFirst, when } from "../lib/format";
import { chartView, GROUPS, INDICATORS, slug, subtitleOf, titleOf, type Indicator } from "../lib/indicators";
import { href, useStored } from "../lib/navigation";
import { CategorySelect } from "./CategorySelect";
import { ChartCanvas, LoadFailed } from "./ChartCanvas";
import { headline } from "./Figures";
import { Ranges } from "./Ranges";

const HEIGHT = 250;
const available = INDICATORS.filter((i) => info(i.id)).length;
/** Name of the tab. The number follows the data. */
export const CHARTS_NAME = `${available} Δείκτες`;
export function Charts() {
  const [years, setYears] = useStored("charts-years", 10), [group, setGroup] = useStored("charts-group", "");
  return (
    <div className="wrap charts">
      <h1>{CHARTS_NAME}</h1>
      <p className="lede">Εξερεύνησε την πορεία κάθε δείκτη και σύγκρινε την Ελλάδα με την Ευρωζώνη.</p>
      <div className="charts-bar">
        <Ranges years={[5, 10, 20, 0]} value={years} onChange={setYears} />
        <CategorySelect value={group} onChange={setGroup} />
        <p className="keys"><span><i className="key key-EL" />Ελλάδα</span><span><i className="key key-EA" />Ευρωζώνη</span></p>
      </div>
      {GROUPS.filter((g) => !group || g.id === group).map((g) => (
        <section key={g.id} className="eco-group" aria-labelledby={`g-${g.id}`}>
          <h2 id={`g-${g.id}`}>{g.name}</h2>
          <div className="eco-grid">{INDICATORS.filter((i) => i.group === g.id).map((i) => <Tile key={i.id} ind={i} years={years} />)}</div>
        </section>
      ))}
    </div>
  );
}

const OFTEN = { A: "Ετήσια", Q: "Τριμηνιαία", M: "Μηνιαία", IRREGULAR: "" };
/** `source` adds a line with the source and how often it comes out, for pages that mix the two. */
export function Tile({ ind, years, source = false }: { ind: Indicator; years: number; source?: boolean }) {
  const f = info(ind.id);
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
  const input = useMemo<ChartInput>(() => ({ ind, spec, geos: (["EL", "EA"] as Geo[]).filter((g) => series(ind.id, g, spec.view).length), years: wait ? 20 : years }), [ind, spec, years, wait]);
  const open = (e: React.MouseEvent) => { if (!(e.target as Element).closest("a, button")) (e.currentTarget.querySelector("a") as HTMLElement).click(); };
  return (
    <article className={source ? "tile tile-source" : "tile"} onClick={open}>
      <h3><a href={href(slug(ind.id))}>{titleOf(ind, spec)}</a></h3>
      <p>{subtitleOf(ind, spec)}{ind.refLine && !ind.base && `. Διακεκομμένη: ${lowerFirst(ind.refLine.label)}`}</p>
      {!info(ind.id) || !last ? <div className="state">Μη διαθέσιμο</div>
        : wait && failed ? <LoadFailed retry={() => setFailed(false)} height={HEIGHT} />
          : <ChartCanvas input={input} className="tile-canvas" height={HEIGHT} label={`${ind.name}, ${when(last.p, now, true)}: ${figure(last.v, now)}.`} />}
      {last && <p className="tile-last"><strong>{figure(last.v, now)}</strong> {spec !== now && "σε σχέση με πέρυσι, "}{when(last.p, now)}<span className="tile-go" aria-hidden="true">Πλήρες διάγραμμα →</span></p>}
      {source && f && <p className="tile-from">Πηγή: <a href={f.source_url} target="_blank" rel="noreferrer">{sourceName(f)} ({f.retrieval.dataset})</a>. {OFTEN[f.frequency]} στοιχεία.</p>}
    </article>
  );
}
