/** Overview: six sections, from the whole economy to households, Europe, debt and the leading indicators. Each one ends with a link to the tab that has more. */
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import type { ChartInput } from "../lib/chart-data";
import { clip, info, ours, series, sourceName } from "../lib/data";
import { figure, num, period, signed, when } from "../lib/format";
import { barEnd, bases, changeSince, convergence, fromAverage, lastPeriod, line, realChange, realLine } from "../lib/households";
import { byId, slug, type Indicator, type ViewSpec } from "../lib/indicators";
import { href, useStored } from "../lib/navigation";
import { ROWS } from "../lib/recession";
import { ChartCanvas } from "./ChartCanvas";
import { CHARTS_NAME } from "./Charts";
import { Delta, headline } from "./Figures";
import { pair, Versus } from "./Versus";

export const LEADS = ["real_gdp", "unemployment_rate", "hicp_inflation"];

/** Figures and charts below the statements, chosen by the owner. No number appears twice on the page. `note` says what the number counts. */
interface Fig { id: string; name?: string; note: string }
export const HOUSEHOLDS: Fig[] = [
  { id: "real_income", note: "Ανά κάτοικο, σε σχέση με πέρυσι" },
  { id: "household_saving_rate", note: "Ποσοστό του εισοδήματος. Κάτω από το μηδέν, ξοδεύουν περισσότερα από όσα εισπράττουν." },
  { id: "house_prices", name: "Τιμές διαμερισμάτων", note: "Σε σχέση με πέρυσι" },
  { id: "food_inflation", note: "Σε σχέση με πέρυσι" },
];
export const DEBT: Fig[] = [
  { id: "government_debt", note: "Ποσοστό του ΑΕΠ" },
  { id: "current_account", note: "Όσα εισπράττουμε από το εξωτερικό μείον όσα πληρώνουμε, % του ΑΕΠ" },
  { id: "bond_spread", note: "Πόσο ακριβότερα δανείζεται η Ελλάδα από τη Γερμανία" },
];
export const LEADING: Fig[] = [
  { id: "economic_sentiment", note: "Το 100 είναι ο μέσος όρος πολλών ετών" },
  { id: "consumer_confidence", note: "Θετικές μείον αρνητικές απαντήσεις" },
  { id: "building_permits", note: "Νέες κατοικίες, μέσος όρος 3 μηνών σε σχέση με πέρυσι" },
];
/** Start of the two charts of pay. The households page opens at a year of its own, also the owner's choice. */
export const PAY_BASE = "2009";

/** Greek GDP growth next to the euro area's, from the rounded figures on the page. Says which is higher, never which is better. */
export function growthNextTo(el: number, ea: number, f: (v: number) => string): string {
  const fall = `όπου το ΑΕΠ μειώθηκε κατά ${f(Math.abs(ea))}`;
  if (el < 0 && ea < 0) return el === ea ? `Ίδια μείωση με την Ευρωζώνη, ${fall}.` : `${el > ea ? "Μικρότερη" : "Μεγαλύτερη"} μείωση από την Ευρωζώνη, ${fall}.`;
  if (ea < 0) return `Η Ευρωζώνη κατέγραψε μείωση ${f(-ea)}.`;
  if (el < 0) return ea > 0 ? `Η Ευρωζώνη κατέγραψε αύξηση ${f(ea)}.` : "Στην Ευρωζώνη το πραγματικό ΑΕΠ έμεινε σταθερό.";
  return `${el === ea ? "Ίδιος ρυθμός με" : `${el > ea ? "Υψηλότερος" : "Χαμηλότερος"} ρυθμός από`} την Ευρωζώνη, όπου η μεταβολή είναι ${f(ea)}.`;
}

/** Greek inflation next to the euro area's. "Faster" only makes sense while prices rise in both. */
export function inflationNextTo(el: number, ea: number, f: (v: number) => string): { head: string; body: string } {
  const head = el > 0 ? "Οι τιμές ανεβαίνουν" : el < 0 ? "Οι τιμές πέφτουν" : "Οι τιμές παραμένουν σταθερές", where = `Ευρωζώνη, όπου ο πληθωρισμός είναι ${f(ea)}.`;
  if (el > 0 && ea > 0) return { head, body: `${el === ea ? "Με τον ίδιο ρυθμό με την" : `${el > ea ? "Πιο γρήγορα" : "Πιο αργά"} από την`} ${where}` };
  return { head, body: el === ea ? `Όσο και στην ${where}` : `Ο πληθωρισμός είναι ${el > ea ? "υψηλότερος" : "χαμηλότερος"} από την Ευρωζώνη, όπου είναι ${f(ea)}.` };
}

/** One statement per indicator, written by rule from the data. */
export function statement(id: string) {
  const x = pair(id);
  if (!x) return null;
  const { el, ea, f } = x;
  const side = (hi: string, lo: string, eq: string) => (el > ea ? hi : el < ea ? lo : eq);
  const text = id === "real_gdp"
    ? { head: el === 0 ? "Το πραγματικό ΑΕΠ παραμένει σταθερό" : `Τόσο ${el > 0 ? "αυξάνεται" : "μειώνεται"} το πραγματικό ΑΕΠ`, body: growthNextTo(el, ea, f) }
    : id === "unemployment_rate"
      ? { head: "Το ποσοστό ανεργίας", body: `${side("Πάνω από τον μέσο όρο", "Κάτω από τον μέσο όρο", "Όσο και ο μέσος όρος")} της Ευρωζώνης, που είναι ${f(ea)}.` }
      : inflationNextTo(el, ea, f);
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
        <p className="band-sub">Η πορεία της ελληνικής οικονομίας, το βιοτικό επίπεδο των νοικοκυριών και η θέση μας στην Ευρώπη.</p>
        <div className="says" role="group" aria-label="Διάλεξε διάγραμμα">
          {LEADS.map((l, i) => {
            const s = statement(l);
            return s && (
              <button key={l} type="button" aria-pressed={i === lead} onClick={() => { picked.current = true; setLead(i); }}>
                <span className="say-num">{num(s.el, s.spec.decimals)}<small>%</small></span>
                <span className="say-text"><strong>{s.head}</strong> <span>{s.body}</span></span>
                <span className="say-foot"><span className="say-when">{when(s.p, s.spec)}</span> <span className="say-go">{i === lead ? "Φαίνεται παρακάτω" : "Δες το διάγραμμα"}</span></span>
              </button>
            );
          })}
        </div>
      </div></section>
      <div className="wrap overview">
        <div ref={chart} className="lead-chart"><LeadChart id={LEADS[lead]} /></div>
        <HouseholdsPart />
        <Convergence />
        <Versus />
        <Part id="ov-debt" title="Χρέος, δανεισμός και συναλλαγές με το εξωτερικό" foot={<Sources ids={DEBT.map((d) => d.id)} />} to={href("charts", { view: "charts", category: "debt-external" })} link="Εξερεύνησε τους σχετικούς δείκτες">
          <div className="minis minis-3">{DEBT.map((d) => <History key={d.id} {...d} />)}</div>
        </Part>
        <Part id="ov-leading" title="Τα πρώτα σημάδια για την πορεία της οικονομίας" foot="Οι δείκτες αποτυπώνουν την πρόσφατη οικονομική δραστηριότητα και τις προσδοκίες. Δεν αποτελούν πρόβλεψη ύφεσης." to={href("recession")} link={`Εξερεύνησε τους ${ROWS.length} δείκτες`}>
          <div className="strip strip-3">{LEADING.map((f) => <Figure key={f.id} {...f} />)}{ARROWS}</div>
        </Part>
      </div>
    </>
  );
}

/** One topic: title, content, and a last line with the source on the left and the way to more on the right. */
function Part({ id, title, sub, children, foot, to, link }: { id: string; title: string; sub?: string; children: ReactNode; foot: ReactNode; to: string; link: string }) {
  return (
    <section className="part" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {sub && <p className="part-sub">{sub}</p>}
      {children}
      <div className="main-foot"><p>{foot}</p><a className="explore" href={to}>{link} →</a></div>
    </section>
  );
}

/** The labels say who sends what to whom; a line under several indicators only names the institutions in them. */
const PUBLISHERS = ["Eurostat", "ΕΛΣΤΑΤ", "Τράπεζα της Ελλάδος", "ΕΚΤ"];
function Sources({ ids }: { ids: string[] }) {
  const all = ids.flatMap((id) => info(id) ?? []), labels = all.map(sourceName).join(), names = PUBLISHERS.filter((n) => labels.includes(n));
  return <>{names.length > 1 ? "Πηγές" : "Πηγή"}: {names.join(", ")}{all.some((f) => ours(f, f.headline)) && ". Υπολογισμοί MoneyMinority"}.</>;
}

/** Closes a row of figures. */
const ARROWS = <p className="strip-note">Τα βέλη δείχνουν τη διαφορά από την προηγούμενη μέτρηση.</p>;

/** The link in the name covers the whole figure. Only the explanation of the change lies above it. */
function Figure({ id, name, note }: Fig) {
  const ind = byId(id), { last, spec } = headline(ind);
  return (
    <div className="fig">
      <h3><a href={href(slug(id))}>{name ?? ind.name}<span className="fig-go" aria-hidden="true">→</span></a></h3>
      <p className="fig-note fig-what">{note}</p>
      <p className="fig-value"><Big ind={ind} /></p>
      <p className="fig-delta"><Delta ind={ind} /></p>
      <p className="fig-note fig-when">{last ? when(last.p, spec) : "Μη διαθέσιμο"}</p>
    </div>
  );
}
function Big({ ind }: { ind: Indicator }) {
  const { last, spec } = headline(ind);
  if (!last) return "–";
  const [n, unit] = figure(last.v, spec).split(/(%| π\.μ\.)$/);
  return <>{n}{unit && <small>{unit}</small>}</>;
}

function HouseholdsPart() {
  return (
    <Part id="ov-households" title="Η οικονομία των νοικοκυριών" to={href("households")} link="Δες αναλυτικά τα Νοικοκυριά"
      foot={<>Μέσος μικτός ετήσιος μισθός πλήρους απασχόλησης. Οι μεταβολές εξαρτώνται από το έτος αφετηρίας. <Sources ids={[...HOUSEHOLDS.map((f) => f.id), "hicp_inflation"]} /></>}>
      <div className="strip">{HOUSEHOLDS.map((f) => <Figure key={f.id} {...f} />)}{ARROWS}</div>
      <PayCharts />
    </Part>
  );
}

const INDEX: ViewSpec = byId("wages").views.find((v) => v.view === "index_100")!;
const REAL: ViewSpec = { view: "yoy_pct", label: "Πραγματική μεταβολή", unit: "percent", decimals: 1, note: "", growth: true };
/** Yearly pay next to prices, and what is left of pay after prices. The same functions as on the households page, so the same year gives the same numbers. */
function PayCharts() {
  const end = lastPeriod("annual"), base = bases("annual").includes(PAY_BASE) ? PAY_BASE : null;
  const inputs = useMemo<{ both: ChartInput; real: ChartInput } | null>(() => {
    if (!base) return null;
    const shared = { ind: byId("wages"), geos: [], years: 0, mini: true }, since = <T extends { p: string }>(pts: T[]) => pts.filter((p) => p.p >= base);
    return {
      both: { ...shared, spec: INDEX, since: base, lines: [{ geo: "EL", name: "Μέσος ετήσιος μισθός", pts: since(line("salary", base, end)) }, { geo: "EA", name: "Τιμές", pts: since(line("prices", base, end)) }] },
      real: { ...shared, spec: REAL, lines: [{ geo: "EL", name: "Αγοραστική δύναμη", pts: since(realLine("annual", base, end)) }] },
    };
  }, [base, end]);
  if (!inputs || !base) return null;
  const pay = changeSince("salary", base, end)!, prices = changeSince("prices", base, end)!, real = realChange(pay, prices), pc = (v: number) => <>{signed(v, 1)}<small>%</small></>;
  const to = href("households", { pay: "annual", base });
  return (
    <div className="minis minis-pay">
      <article className="mfig">
        <h3><a href={to}>Μισθοί και τιμές<span className="fig-go" aria-hidden="true">→</span></a></h3>
        <p className="fig-note">Μεταβολή από το {base} έως το {end}. Στο διάγραμμα, {base} = 100.</p>
        <p className="mfig-values"><span><b>{pc(pay)}</b> <span><i className="key key-EL" />Μέσος ετήσιος μισθός</span></span> <span><b>{pc(prices)}</b> <span><i className="key key-EA" />Τιμές</span></span></p>
        <ChartCanvas lazy input={inputs.both} className="mfig-canvas" label={`Δείκτης, ${base} = 100. Έως το ${end}: μέσος ετήσιος μισθός ${signed(pay, 1)}%, τιμές ${signed(prices, 1)}%.`} />
      </article>
      <article className="mfig">
        <h3><a href={to}>Αγοραστική δύναμη μισθού<span className="fig-go" aria-hidden="true">→</span></a></h3>
        <p className="fig-note">Πραγματική μεταβολή από το {base}</p>
        <p className="mfig-values"><span><b>{pc(real)}</b> <span><i className="key key-EL" />Αφού υπολογιστεί ο πληθωρισμός</span></span></p>
        <ChartCanvas lazy input={inputs.real} className="mfig-canvas" label={`Αγοραστική δύναμη του μέσου ετήσιου μισθού, από το ${base} έως το ${end}: ${signed(real, 1)}%.`} />
      </article>
    </div>
  );
}

/** Greece next to the average of the EU, not of the euro area. */
function Convergence() {
  const c = convergence();
  if (!c) return null;
  const end = barEnd(c.rows.map((r) => r.value)), at = (v: number) => `${(v / end) * 100}%`;
  return (
    <Part id="ov-europe" title="Πόσο απέχουμε από την Ευρώπη;" sub={`Ανά κάτοικο, με υπολογισμένες τις διαφορές στις τιμές των χωρών. Ο μέσος όρος της ΕΕ είναι 100. Στοιχεία ${c.year}.`} to={href("households", "living-standards")} link="Δες την ιστορική εξέλιξη"
      foot={<>Πηγή: {c.source && <a href={c.source.url} target="_blank" rel="noreferrer">Eurostat ({c.source.dataset})</a>}. {c.marks}</>}>
      <div className="conv">
        <p className="conv-row conv-top" aria-hidden="true"><span /><span className="conv-plot"><i style={{ left: at(100) }}>Μέσος όρος ΕΕ = 100</i></span><span /></p>
        {c.rows.map((r) => (
          <div key={r.id} className="conv-row">
            <h3><a href={href(slug(r.id))}>{byId(r.id).name}</a><small>{fromAverage(r.value)}</small></h3>
            <span className="conv-plot" aria-hidden="true"><b style={{ width: at(r.value) }} /><i style={{ left: at(100) }} /></span>
            <p className="conv-value">{num(r.value, 0)}</p>
          </div>
        ))}
      </div>
    </Part>
  );
}

const HISTORY_YEARS = 10;
/** One indicator with its last ten years, at the frequency of its source. */
function History({ id, name, note }: Fig) {
  const ind = byId(id), { last, spec, geo } = headline(ind);
  const input = useMemo<ChartInput>(() => ({ ind, spec, geos: [], years: 0, mini: true, lines: [{ geo, name: "Ελλάδα", pts: clip(series(id, geo, spec.view), HISTORY_YEARS) }] }), [id]);
  return (
    <article className="mfig">
      <h3><a href={href(slug(id))}>{name ?? ind.name}<span className="fig-go" aria-hidden="true">→</span></a></h3>
      <p className="fig-note">{note}</p>
      <p className="mfig-values"><span><b><Big ind={ind} /></b> <span>{last ? when(last.p, spec) : "Μη διαθέσιμο"}</span></span></p>
      {last ? <ChartCanvas lazy input={input} className="mfig-canvas" label={`${ind.name}, τελευταία ${HISTORY_YEARS} έτη. ${when(last.p, spec, true)}: ${figure(last.v, spec)}.`} /> : <div className="state">Μη διαθέσιμο</div>}
    </article>
  );
}

function LeadChart({ id }: { id: string }) {
  const ind = byId(id), spec = ind.views[0], x = pair(id);
  const input = useMemo<ChartInput>(() => ({ ind, spec, geos: ["EL", "EA"], years: 0, notes: true }), [ind, spec]);
  return (
    <figure className="main-chart">
      <figcaption>
        <div><h2>{ind.title}</h2><p>{ind.name}, {spec.note}</p></div>
        <p className="keys"><span><i className="key key-EL" />Ελλάδα</span><span><i className="key key-EA" />Ευρωζώνη</span>{ind.refLine && <span className="ref-key"><i className="key" />{ind.refLine.label}</span>}</p>
      </figcaption>
      <ChartCanvas input={input} className="main-canvas" label={x ? `${ind.name}, ${period(x.p, true)}: Ελλάδα ${x.f(x.el)}, Ευρωζώνη ${x.f(x.ea)}. Οι τιμές υπάρχουν στη σελίδα του δείκτη.` : ind.name} />
      <div className="main-foot">
        <p>Πηγή: <a href={info(id)?.source_url} target="_blank" rel="noreferrer">Eurostat</a>{ind.views.length > 1 ? ", υπολογισμοί MoneyMinority" : ""}. {x && `Τελευταία παρατήρηση: ${period(x.p)}.`} <a className="lead-own" href={href(slug(id))}>Εξερεύνησε τον δείκτη</a></p>
        <a className="explore" href={href("charts", { view: "charts" })}>Εξερεύνησε και τους {CHARTS_NAME.toLocaleLowerCase("el")} →</a>
      </div>
    </figure>
  );
}
