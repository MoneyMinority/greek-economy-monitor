import { useEffect, useId, useMemo, useRef, useState } from "react";
import { chartSeries, spikeLimit, type ChartInput } from "../lib/chart-data";
import { countriesLoaded, countryNotes, info, isLoaded, isOverdue, lastPoint, load, ours, loadCountries, markText, series, sourceName, type Geo } from "../lib/data";
import { copyText, saveBlob } from "../lib/save";
import { DEFAULT_YEARS, RANGES, writeChart } from "../lib/share";
import { period, value, when } from "../lib/format";
import { addCountry, chosen, colourKey, FIRST, geoName, MAX_EXTRA, removeCountry, useSlots } from "../lib/countries";
import { chartView, slug, subtitleOf, titleOf, type Indicator } from "../lib/indicators";
import { href, keepInAddress, useStored } from "../lib/navigation";
import { track } from "../lib/visits";
import { ChartCanvas, LoadFailed } from "./ChartCanvas";
import { RangeStrip } from "./Figures";
import { Ranges } from "./Ranges";

type Dialog = typeof import("./ExportDialog").ExportDialog;
interface Props { ind: Indicator; height: number; heading?: "h2" | "h3"; /** The indicator's own view already shows these facts. */ plain?: boolean }

/** Loads the full series first. The space is reserved, so nothing jumps. */
export function ChartPanel(props: Props) {
  const { ind, height } = props;
  const [state, setState] = useState<"loading" | "ready" | "failed">(isLoaded(ind.id) ? "ready" : "loading");
  useEffect(() => {
    if (state !== "loading" || !info(ind.id)) return;
    let live = true;
    load(ind.id).then(() => live && setState("ready"), () => live && setState("failed"));
    return () => { live = false; };
  }, [ind.id, state]);
  if (!info(ind.id)) return <div className="state" role="status"><strong>Ο δείκτης δεν είναι διαθέσιμος.</strong> Δεν υπάρχουν επιβεβαιωμένα στοιχεία από την πηγή.</div>;
  if (state === "failed") return <LoadFailed retry={() => setState("loading")} height={height} />;
  if (state === "loading") return <div className="chart-wait" style={{ minHeight: height + 260 }} role="status"><span className="sr-only">Φόρτωση διαγράμματος</span></div>;
  return <Panel {...props} />;
}

function Panel({ ind, height, heading: Title = "h3", plain }: Props) {
  const [years, setYears] = useStored(`years:${ind.id}`, DEFAULT_YEARS);
  const [own, setOwn] = useStored<[number, number] | null>(`own:${ind.id}`, null);
  const [viewIx, setViewIx] = useStored(`view:${ind.id}`, ind.views.indexOf(chartView(ind)));
  const [table, setTable] = useStored(`table:${ind.id}`, false), mode = table ? "table" : "chart";
  const [more, setMore] = useStored(`more:${ind.id}`, false);
  const [Export, setExport] = useState<Dialog | null>(null), [exportFailed, setExportFailed] = useState(false);
  const openExport = () => { setExportFailed(false); import("./ExportDialog").then((m) => setExport(() => m.ExportDialog), () => setExportFailed(true)); };
  const [copied, setCopied] = useState("");
  const spec = ind.views[viewIx] ?? ind.views[0];
  const slots = useSlots();
  const [extraState, setExtraState] = useState<"ready" | "failed" | null>(countriesLoaded(ind.id) ? "ready" : null);
  // Other countries have no 12-month totals.
  const offered = spec.view === "rolling_sum_12" ? [] : info(ind.id)!.countries.filter((c) => c !== ind.base);
  const extras = chosen().filter((c) => offered.includes(c));
  useEffect(() => {
    if (!extras.length || countriesLoaded(ind.id) || extraState === "failed") return;
    let live = true;
    loadCountries(ind.id).then(() => live && setExtraState("ready"), () => live && setExtraState("failed"));
    return () => { live = false; };
  }, [ind.id, slots, extraState]);
  const available = ["EL", "EA", ...extras].filter((g) => series(ind.id, g, spec.view).length);
  const [hidden, setHidden] = useStored<Geo[]>(`hidden:${ind.id}`, []);
  const visible = available.filter((g) => !hidden.includes(g)), geos = visible.length ? visible : available;
  const missing = offered.length ? chosen().filter((c) => c !== ind.base && !available.includes(c) && (!offered.includes(c) || extraState === "ready")) : [];
  const root = useRef<HTMLElement>(null);
  const uid = useId();
  const input = useMemo<ChartInput>(() => ({ ind, spec, geos, years, window: own ? { from: Date.UTC(own[0], 0, 1), to: Date.UTC(own[1], 11, 31) } : undefined }), [ind, spec, geos.join(), slots, years, own]);
  const spike = spikeLimit(input);
  const file = info(ind.id)!;
  const allYears = available.flatMap((g) => series(ind.id, g, spec.view).map((p) => new Date(p.t).getUTCFullYear()));
  const [y0, y1] = [Math.min(...allYears), Math.max(...allYears)];
  // A link can hold years outside the series. They stay visible in the lists, and the chart says what is missing.
  const yearList = [...new Set([...Array.from({ length: y1 - y0 + 1 }, (_, i) => y0 + i), ...(own ?? [])])].sort((a, b) => a - b);
  const late = available.filter((g) => isOverdue(ind.id, g));

  const toggle = (g: Geo) => setHidden(hidden.includes(g) ? hidden.filter((x) => x !== g) : geos.length > 1 ? [...hidden, g] : hidden);
  const rows = chartSeries(input);
  const marks = markText(file.marks, (g, y) => rows.some((r) => r.geo === g && r.pts.some((p) => p.p === y)));
  // The address of the indicator's own page follows the choices, and the share button writes the same thing.
  const both = ["EL", "EA"].filter((g) => series(ind.id, g, spec.view).length), kept = [...both.filter((g) => !hidden.includes(g)), ...chosen()];
  const start = chartView(ind).view, choice = writeChart(ind, { geos: kept.length ? kept : both, years, own, view: spec.view, table }, start);
  const asItOpens = !own && years === DEFAULT_YEARS && spec.view === start && !table && choice.countries === both.join();
  const address = JSON.stringify(asItOpens ? {} : choice);
  useEffect(() => { if (plain) keepInAddress(slug(ind.id), JSON.parse(address)); }, [plain, ind.id, address]);
  const clear = useRef(0);
  useEffect(() => () => clearTimeout(clear.current), []);
  const share = async () => {
    const ok = await copyText(new URL(href(slug(ind.id), choice), location.href).href);
    if (ok) track("chart_link", { indicator: ind.id });
    setCopied(ok ? "Ο σύνδεσμος αντιγράφηκε" : "Η αντιγραφή δεν έγινε");
    clearTimeout(clear.current);
    clear.current = window.setTimeout(() => setCopied(""), 2500);
  };

  const lastOf = (g: Geo) => lastPoint(rows.find((r) => r.geo === g)?.pts ?? series(ind.id, g, spec.view));
  const option = (c: string) => <option key={c} value={c}>{geoName(c)}</option>;
  const notes = countryNotes(ind.id, extras);
  const compare = (
    <fieldset className="compare">
      <legend>Σύγκριση</legend>
      {available.map((g) => {
        const last = lastOf(g);
        return (
          <label key={g} className="compare-item">
            <input type="checkbox" checked={geos.includes(g)} onChange={() => (g === "EL" || g === "EA" ? toggle(g) : removeCountry(g))} />
            <span className={`key key-${colourKey(g)}`} aria-hidden="true" />
            <span className="compare-name">{ind.step ? "Ευρωζώνη (ενιαίο)" : geoName(g)}</span>
            {last && <span className="compare-val"><span className="num">{value(last.v, spec.unit, spec.decimals)}</span>{(!extras.length || last.p !== lastOf("EL")?.p) && <> <span className="muted">{when(last.p, spec)}</span></>}</span>}
          </label>
        );
      })}
      {ind.refLine && spec === ind.views[0] && <span className="ref-key"><i className="key" aria-hidden="true" />{ind.refLine.label}</span>}
      {offered.length > 0 && extras.length < MAX_EXTRA && (
        <select className="add-country" aria-label="Πρόσθεσε χώρα στη σύγκριση" value="" onPointerEnter={() => void loadCountries(ind.id).catch(() => {})} onChange={(e) => { addCountry(e.target.value); track("compare_country", { country: e.target.value, indicator: ind.id }); }}>
          <option value="">Πρόσθεσε χώρα</option>
          {FIRST.filter((c) => offered.includes(c) && !extras.includes(c)).map(option)}
          <optgroup label="Όλες οι άλλες">{offered.filter((c) => !FIRST.includes(c) && !extras.includes(c)).sort((a, b) => geoName(a).localeCompare(geoName(b), "el")).map(option)}</optgroup>
        </select>
      )}
      {missing.length > 0 && <span className="muted compare-missing">Χωρίς στοιχεία εδώ: {missing.map(geoName).join(", ")}</span>}
      {extraState === "failed" && <span className="muted" role="alert">Τα στοιχεία των άλλων χωρών δεν φορτώθηκαν. <button type="button" className="link" onClick={() => setExtraState(null)}>Δοκίμασε ξανά</button></span>}
    </fieldset>
  );
  const setYear = (i: 0 | 1, y: number) => { const [a, b] = own ?? [y0, y1]; setOwn(i === 0 ? [y, Math.max(y, b)] : [Math.min(a, y), y]); };
  // With more countries the names need the room.
  const facts = !extras.length && rows.filter((r) => r.geo === available[0]).map((r) => {
    const ok = r.pts.filter((p) => p.v != null);
    if (!ok.length) return null;
    const hi = ok.reduce((a, b) => (b.v! > a.v! ? b : a)), lo = ok.reduce((a, b) => (b.v! < a.v! ? b : a));
    return (
      <dl className="facts" key={r.geo}>
        <div><dt>Υψηλότερη τιμή περιόδου</dt><dd><span className="num">{value(hi.v, spec.unit, spec.decimals)}</span> <span className="muted">{when(hi.p, spec)}</span></dd></div>
        <div><dt>Χαμηλότερη τιμή περιόδου</dt><dd><span className="num">{value(lo.v, spec.unit, spec.decimals)}</span> <span className="muted">{when(lo.p, spec)}</span></dd></div>
      </dl>
    );
  });

  return (
    <figure ref={root} className="chart" aria-labelledby={`${uid}-t`}>
      <figcaption className="chart-head">
        <Title id={`${uid}-t`} className="chart-title">{titleOf(ind, spec)}</Title>
        <p className="chart-sub">{subtitleOf(ind, spec)}</p>
      </figcaption>
      <div className="chart-controls">
        <Ranges years={(more || [1, 3].includes(years) && !own ? RANGES : [5, 10, 20, 0]).filter((y) => y !== 1 || file.frequency !== "A")} value={own ? null : years} onChange={(y) => { setYears(y); setOwn(null); }}>
          {(more || own) && <button type="button" aria-pressed={own != null} onClick={() => setOwn(own ? null : [Math.max(y0, y1 - 10), y1])}>{own && !more ? `${own[0]} έως ${own[1]}` : "Διάστημα"}</button>}
        </Ranges>
        <button type="button" className="more" aria-expanded={more} aria-controls={`${uid}-m`} onClick={() => setMore(!more)}>{more ? "Λιγότερα" : "Περισσότερα"}</button>
      </div>
      {more && (
        <div className="chart-more" id={`${uid}-m`}>
          {own && (
            <div className="own" role="group" aria-label="Δικό σου διάστημα">
              {([0, 1] as const).map((i) => <label key={i}>{i ? "έως" : "από"} <select value={own[i]} onChange={(e) => setYear(i, Number(e.target.value))}>{yearList.map((y) => <option key={y}>{y}</option>)}</select></label>)}
            </div>
          )}
          <div className="more-row">
            {ind.views.length > 1 && (
              <label className="unit"><span>Τρόπος προβολής</span>
                <select value={ind.views.indexOf(spec)} onChange={(e) => setViewIx(Number(e.target.value))}>
                  {ind.views.map((v, i) => <option key={v.view} value={i}>{v.label}</option>)}
                </select>
              </label>
            )}
            <div className="seg" role="group" aria-label="Μορφή">
              <button type="button" aria-pressed={mode === "chart"} onClick={() => setTable(false)}>Διάγραμμα</button>
              <button type="button" aria-pressed={mode === "table"} onClick={() => setTable(true)}>Πίνακας</button>
            </div>
            <div className="actions">
              {document.fullscreenEnabled && <button type="button" className="full" onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : root.current!.requestFullscreen())}>Πλήρης οθόνη</button>}
              <span className="share"><button type="button" onClick={share}>Κοινοποίηση</button><span role="status" className={copied ? "copied" : "sr-only"}>{copied}</span></span>
              <button type="button" disabled={!rows.length} onClick={() => { csv(ind, rows); track("chart_csv", { indicator: ind.id }); }}>CSV</button>
              <button type="button" disabled={!rows.length} onClick={openExport}>Λήψη εικόνας</button>
            </div>
          </div>
          {compare}
          <div className="more-facts">{facts}<RangeStrip ind={ind} /></div>
        </div>
      )}
      {!more && <p className="keys">{geos.map((g) => <span key={g}><i className={`key key-${colourKey(g)}`} />{ind.step ? "Ευρωζώνη (ενιαίο)" : geoName(g)}</span>)}{ind.refLine && spec === ind.views[0] && <span className="ref-key"><i className="key" />{ind.refLine.label}</span>}</p>}
      <div className="chart-main">
        {!rows.length ? <div className="state" role="status">Δεν υπάρχουν στοιχεία σε αυτό το διάστημα.</div> : mode === "chart"
          ? <ChartCanvas input={input} className="chart-canvas" height={height} label={`${ind.name}: ${rows.map((r) => { const l = r.pts.filter((p) => p.v != null).at(-1)!; return `${geoName(r.geo)} ${value(l.v, spec.unit, spec.decimals)}, ${when(l.p, spec, true)}`; }).join(". ")}. Οι τιμές υπάρχουν και σε πίνακα, στα «Περισσότερα».`} />
          : <DataTable rows={rows} height={height} fmt={(v) => value(v, spec.unit, spec.decimals)} />}
        {spike && mode === "chart" && spike.clipped.length > 0 && (
          <p className="chart-note">Ο άξονας σταματά στο {value(spike.limit, spec.unit, 0)}. Εκτός κλίμακας: {when(spike.clipped[0].p, spec)}, {value(spike.clipped[0].v, spec.unit, 0)}{spike.clipped.length > 1 ? ` και ${spike.clipped.length - 1} ακόμη τιμές` : ""}.</p>
        )}
      </div>
      <div className="chart-foot">
        {(ind.caveat || marks) && <p className="chart-note">{ind.caveat} {marks}</p>}
        {notes.length > 0 && <details className="country-notes"><summary>Σημειώσεις για τη σύγκριση</summary><ul>{notes.map((n) => <li key={n.geo}>{n.geo && <strong>{geoName(n.geo)}. </strong>}{n.text}</li>)}</ul></details>}
        {late.length > 0 && <p className="late">Τα νέα στοιχεία από την πηγή έχουν καθυστερήσει. Δείχνουμε τα τελευταία επιβεβαιωμένα.</p>}
        <div className="chart-meta">
          <p>Πηγή: <a href={file.source_url} target="_blank" rel="noreferrer">{sourceName(file)} ({file.retrieval.dataset ?? file.retrieval.flow ?? file.source_url.split("/").pop()})</a>{ours(file, spec.view) ? ", υπολογισμοί MoneyMinority" : ""}. Τελευταία παρατήρηση: {when(lastPoint(series(ind.id, available[0], spec.view))!.p, spec)}.</p>
          {!plain && <a className="explore" href={href(slug(ind.id))}>Όλα για τον δείκτη →</a>}
        </div>
      </div>
      {exportFailed && <p className="late" role="alert">Η λήψη εικόνας δεν άνοιξε. Έλεγξε τη σύνδεση και δοκίμασε ξανά.</p>}
      {Export && <Export input={input} onClose={() => setExport(null)} />}
    </figure>
  );
}

type Rows = ReturnType<typeof chartSeries>;
function merge(rows: Rows) {
  const all = new Map<string, Partial<Record<Geo, number | null>>>();
  for (const r of rows) for (const p of r.pts) all.set(p.p, { ...all.get(p.p), [r.geo]: p.v });
  return [...all].sort(([a], [b]) => (a < b ? 1 : -1));
}
function DataTable({ rows, height, fmt }: { rows: Rows; height: number; fmt: (v: number | null | undefined) => string }) {
  return (
    <div className="data-scroll" style={{ maxHeight: height }} tabIndex={0} role="region" aria-label="Πίνακας τιμών">
      <table className="data-table">
        <thead><tr><th scope="col">Περίοδος</th>{rows.map((r) => <th key={r.geo} scope="col">{geoName(r.geo)}</th>)}</tr></thead>
        <tbody>{merge(rows).map(([p, v]) => <tr key={p}><th scope="row">{period(p)}</th>{rows.map((r) => <td key={r.geo} className="num">{fmt(v[r.geo])}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
function csv(ind: Indicator, rows: Rows) {
  const lines = [["period", ...rows.map((r) => r.geo)].join(",")];
  for (const [p, v] of merge(rows).reverse()) lines.push([p, ...rows.map((r) => v[r.geo] ?? "")].join(","));
  void saveBlob(`${ind.id}.csv`, new Blob([lines.join("\n")], { type: "text/csv" }));
}
