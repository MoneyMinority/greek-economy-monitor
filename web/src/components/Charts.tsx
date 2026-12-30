/** Every indicator by topic, as charts with one time range or as a table. Search and topic hold for both. */
import { useEffect, useMemo, useState } from "react";
import type { ChartInput } from "../lib/chart-data";
import { chosen, geoName, setCountries, useSlots } from "../lib/countries";
import { info, isLoaded, load, series, sourceName, type Geo } from "../lib/data";
import { figure, lowerFirst, normalize, when } from "../lib/format";
import { chartView, GROUPS, inCategory, INDICATORS, slug, subtitleOf, titleOf, type Indicator } from "../lib/indicators";
import { href, keepInAddress, useStored } from "../lib/navigation";
import { CategorySelect } from "./CategorySelect";
import { ChartCanvas, LoadFailed } from "./ChartCanvas";
import { headline } from "./Figures";
import { IndicatorTable } from "./IndicatorTable";
import { Ranges } from "./Ranges";

const HEIGHT = 250;
const available = INDICATORS.filter((i) => info(i.id)).length;
/** Name of the tab. The number follows the data. */
export const CHARTS_NAME = `${available} Δείκτες`;
/** On a phone the charts are some seventeen screens, so there the page opens with the table. */
const phone = () => typeof matchMedia === "function" && matchMedia("(max-width: 700px)").matches;
const VIEWS = [["charts", "Διαγράμματα"], ["table", "Πίνακας"]] as const;
export function Charts() {
  const [years, setYears] = useStored("charts-years", 10), [picked, setView] = useStored<string>("charts-view", phone() ? "table" : "charts"), table = picked === "table";
  const [query, setQuery] = useStored("query", ""), [group, setGroup] = useStored("group", "");
  const slots = useSlots(), countries = table ? chosen() : [];
  useEffect(() => {
    keepInAddress("charts", { ...(table !== phone() ? { view: table ? "table" : "charts" } : {}), ...(group ? { category: group } : {}), ...(countries.length ? { countries: ["EL", "EA", ...countries].join(",") } : {}) });
  }, [table, group, slots]);
  const q = normalize(query.trim());
  const match = (i: Indicator) => inCategory(i, group) && (!q || normalize(`${i.name} ${i.short} ${i.aliases}`).includes(q));
  const groups = GROUPS.map((g) => ({ ...g, rows: INDICATORS.filter((i) => i.group === g.id && match(i)) })).filter((g) => g.rows.length);
  return (
    <div className="wrap charts">
      <h1>{CHARTS_NAME}</h1>
      <p className="lede">Εξερεύνησε την πορεία κάθε δείκτη και σύγκρινε την Ελλάδα με την Ευρωζώνη.</p>
      <div className="charts-find">
        <div className="seg" role="group" aria-label="Προβολή">{VIEWS.map(([v, name]) => <button key={v} type="button" aria-pressed={table === (v === "table")} onClick={() => setView(v)}>{name}</button>)}</div>
        <div className="filters">
          <label><span className="sr-only">Αναζήτηση δείκτη</span><input type="search" placeholder="Αναζήτηση δείκτη" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
          <CategorySelect value={group} onChange={setGroup} />
        </div>
      </div>
      {!table && <div className="charts-bar">
        <Ranges years={[5, 10, 20, 0]} value={years} onChange={setYears} />
        <p className="keys"><span><i className="key key-EL" />Ελλάδα</span><span><i className="key key-EA" />Ευρωζώνη</span></p>
      </div>}
      {countries.length > 0 && <p className="charts-with">Άνοιξε έναν δείκτη για να τον συγκρίνεις. Επιλεγμένες χώρες: <strong>{countries.map(geoName).join(", ")}</strong>. <button type="button" className="link" onClick={() => setCountries([])}>Καθαρισμός</button></p>}
      {groups.length === 0 ? (
        <div className="state charts-none" role="status"><strong>Δεν βρέθηκε δείκτης.</strong> <button type="button" className="link" onClick={() => { setQuery(""); setGroup(""); }}>Καθαρισμός φίλτρων</button></div>
      ) : table ? <IndicatorTable groups={groups} /> : groups.map((g) => (
        <section key={g.id} className="eco-group" aria-labelledby={`g-${g.id}`}>
          <h2 id={`g-${g.id}`}>{g.name}</h2>
          <div className="eco-grid">{g.rows.map((i) => <Tile key={i.id} ind={i} years={years} />)}</div>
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
