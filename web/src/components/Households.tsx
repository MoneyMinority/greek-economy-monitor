/** Households: what rose more, pay or prices, then income and saving. The base year is the reader's choice. */
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { judgePrices, marks } from "../lib/comparison";
import type { ChartInput } from "../lib/chart-data";
import { info, lastPoint, markText, series } from "../lib/data";
import { figure, num, period, signed } from "../lib/format";
import { byYear, bases, changeSince, COSTS, costs, DEFAULT_PAY, defaultBase, HARDSHIPS, hardship, history, KNOWN_BASES, lastPeriod, line, LIVING, opening, PAY, PAYS, type Cost, type Pay } from "../lib/households";
import { geoName } from "../lib/countries";
import { byId, slug } from "../lib/indicators";
import { href, keepInAddress, useStored } from "../lib/navigation";
import { ChartCanvas } from "./ChartCanvas";
import { Tile } from "./Charts";
import { usePopover } from "./Tip";
import { Dumbbell } from "./Versus";

const MORE = ["wages", "hicp_inflation", "food_inflation", "house_prices", "unemployment_rate", "consumer_confidence"];

export function Households() {
  return (
    <div className="wrap charts households">
      <h1>Νοικοκυριά</h1>
      <p className="lede">Φτάνουν τα χρήματα για όσα ακρίβυναν; Μισθοί, τιμές, εισόδημα και αποταμίευση στην Ελλάδα.</p>
      <WagesAndPrices />
      <Income />
      <Living />
      <section className="eco-group" aria-labelledby="hh-shares">
        <h2 id="hh-shares">Πώς κατανέμεται το εισόδημα;</h2>
        {KEYS}
        <div className="eco-grid"><Tile ind={byId("income_inequality")} years={20} source /><Tile ind={byId("poverty_risk")} years={20} source /></div>
      </section>
      <Hardships />
      <details className="about">
        <summary><h2>Πώς διαβάζονται αυτά τα στοιχεία;</h2></summary>
        <div>
          <h3>Οι μισθοί</h3><p>Ο ετήσιος μισθός και το ωρομίσθιο είναι μέσοι όροι, πριν από φόρους και εισφορές. Δεν δείχνουν τι παίρνει κάθε εργαζόμενος. Αλλάζουν και όταν αλλάζει το είδος των θέσεων. Η αγοραστική δύναμη δείχνει πόσα αγοράζει ο μισθός. Υπολογίζεται πάντα με τον γενικό πληθωρισμό, όποια τιμή κι αν διαλέξεις στο διάγραμμα.</p>
          <h3>Οι τιμές</h3><p>Αφετηρία είναι ο μέσος όρος του έτους που διαλέγεις, και η εικόνα αλλάζει μαζί της. Το 2021, για παράδειγμα, οι μισθοί ήταν χαμηλότεροι από το 2009. Διαφορές μίας ή δύο μονάδων δεν έχουν σημασία. Τα ενοίκια είναι όσα πληρώνουν όλοι οι ενοικιαστές και όχι όσα ζητούν οι νέες αγγελίες. Οι τιμές διαμερισμάτων βασίζονται σε εκτιμήσεις τραπεζών.</p>
          <h3>Το εισόδημα και οι δυσκολίες</h3><p>Το πραγματικό εισόδημα είναι μέσος όρος για όλους τους κατοίκους, χωρίς τον πληθωρισμό, και τα ελληνικά στοιχεία από το 2024 είναι προσωρινά. Το διάμεσο εισόδημα είναι σε τρέχοντα ευρώ και υπολογίζεται με άλλη μέθοδο, οπότε η διαφορά των δύο δεν μετρά την ανισότητα. Το διάμεσο εισόδημα, η ανισότητα, ο κίνδυνος φτώχειας και οι δυσκολίες βγαίνουν από έρευνα σε νοικοκυριά. Γράφουμε το έτος της έρευνας, ενώ τα εισοδήματα αφορούν το προηγούμενο έτος. Στην έρευνα του 2025 το έκτακτο έξοδο ήταν περίπου 500 € στην Ελλάδα. Το ποσό διαφέρει από χώρα σε χώρα.</p>
        </div>
      </details>
      <nav className="related" aria-label="Σχετικοί δείκτες"><h2>Σχετικοί δείκτες</h2><p>{MORE.map((id) => <a key={id} href={href(slug(id))}>{byId(id).name}</a>)}</p></nav>
    </div>
  );
}

const KEYS = <p className="keys hh-keys"><span><i className="key key-EL" />Ελλάδα</span><span><i className="key key-EA" />Ευρωζώνη</span></p>;

const INCOMES = [["real_income", "Πραγματικό ανά κάτοικο"], ["median_income", "Διάμεσο"]] as const;
/** Two measures of income that cannot share an axis: real, per head and by quarter, or in euro, per equivalent adult and by year. */
function Income() {
  const [picked, pick] = useStored<string>("household-income", "real_income"), id = picked === "median_income" ? picked : "real_income";
  return (
    <section className="eco-group" aria-labelledby="hh-income">
      <h2 id="hh-income">Τι μένει στο νοικοκυριό</h2>
      <div className="hh-tools">
        <div className="seg" role="group" aria-label="Ποιο εισόδημα δείχνει το διάγραμμα">{INCOMES.map(([i, name]) => <button key={i} type="button" aria-pressed={i === id} onClick={() => pick(i)}>{name}</button>)}</div>
        {KEYS}
      </div>
      <div className="eco-grid"><Tile key={id} ind={byId(id)} years={20} source /><Tile ind={byId("household_saving_rate")} years={20} source /></div>
    </section>
  );
}

/** Two indicators for Greece on one scale, EU = 100. The colours stand for the indicators, not for countries. */
function Living() {
  const input = useMemo<ChartInput>(() => {
    const ind = byId("gdp_per_capita_pps");
    return { ind, spec: ind.views[0], geos: [], years: 0, lines: LIVING.map((l) => ({ geo: l.key, name: l.name, pts: series(l.id, "EL", "original") })) };
  }, []);
  const rows = LIVING.flatMap((l) => { const f = info(l.id), last = lastPoint(series(l.id, "EL", "original")); return f && last ? [{ ...l, f, last, full: byId(l.id).name }] : []; });
  if (rows.length < 2) return null;
  const marks = markText(rows[0].f.marks), same = rows[0].f.source_url === rows[1].f.source_url;
  return (
    <section className="eco-group" id="living-standards" aria-labelledby="hh-living">
      <h2 id="hh-living">Πώς συγκρίνεται το βιοτικό μας επίπεδο με την Ευρώπη;</h2>
      <p className="lede">Το κατά κεφαλήν ΑΕΠ δείχνει πόσο παράγει μια οικονομία ανά κάτοικο. Η πραγματική ατομική κατανάλωση δείχνει πόσα αγαθά και υπηρεσίες καταναλώνουν οι κάτοικοί της, συμπεριλαμβανομένων όσων παρέχει το κράτος, όπως η υγεία και η εκπαίδευση.</p>
      <figure className="main-chart hh-living">
        <figcaption>
          <div><p>Ελλάδα, ανά κάτοικο σε μονάδες αγοραστικής δύναμης, ΕΕ = 100</p></div>
          <p className="keys">{rows.map((r) => <span key={r.id}><i className={`key key-${r.key}`} />{r.full}</span>)}<span className="ref-key"><i className="key" />ΕΕ = 100</span></p>
        </figcaption>
        <ChartCanvas input={input} className="main-canvas" label={`Ελλάδα, ΕΕ = 100. ${rows.map((r) => `${r.full}, ${r.last.p}: ${num(r.last.v!, 0)}`).join(". ")}.`} />
        <div className="main-foot">
          <p>Πηγή: {(same ? rows.slice(0, 1) : rows).map((r) => <a key={r.id} href={r.f.source_url} target="_blank" rel="noreferrer">Eurostat ({r.f.retrieval.dataset})</a>)}. {marks}</p>
          <p className="hh-links">{rows.map((r) => <a key={r.id} className="explore" href={href(slug(r.id))}>{r.full} →</a>)}</p>
        </div>
      </figure>
    </section>
  );
}

function WagesAndPrices() {
  const [picked, pick] = useStored<Cost>("household-cost", "prices");
  const [asked, setBase] = useStored<string | null>("household-base", null);
  const [askedPay, setPay] = useStored<Pay>("household-pay", DEFAULT_PAY);
  const chart = useRef<HTMLElement>(null), clicked = useRef(false);
  // After a click, bring the chart into view if it is below the fold.
  useEffect(() => { if (clicked.current) chart.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [picked]);
  const pay = PAYS.includes(askedPay) ? askedPay : DEFAULT_PAY, { series, name: payName, note } = PAY[pay], end = lastPeriod(pay), years = bases(pay);
  const base = asked && years.includes(asked) ? asked : defaultBase(pay);
  // A price without data for the year cannot be drawn. All prices always can (bases).
  const known = COSTS.filter((c) => changeSince(c.id, base, end) != null), unknown = COSTS.filter((c) => !known.includes(c));
  const chosen = known.find((c) => c.id === picked) ?? COSTS[0];
  useEffect(() => {
    const usual = pay === DEFAULT_PAY && base === defaultBase(pay) && chosen.id === "prices";
    // Pay and year together, so that a link means the same after the defaults change.
    keepInAddress("households", usual ? {} : { pay, base, ...(chosen.id !== "prices" ? { compare: slug(chosen.id) } : {}) });
  }, [pay, base, chosen]);
  const input = useMemo<ChartInput>(() => {
    const ind = byId("wages"), spec = ind.views.find((v) => v.view === "index_100")!;
    return { ind, spec, geos: [], years: 0, lines: [{ geo: "EL", name: payName, pts: line(series, base, end) }, { geo: "other", name: chosen.name, pts: line(chosen.id, base, end) }], since: base };
  }, [chosen, base, series, payName, end]);
  const frames = useMemo(() => byYear(series, base, end), [series, base, end]);
  const [year, setYear] = useState<string | null>(null);
  // One step per year, then the page as it was. Another choice ends it.
  useEffect(() => setYear(null), [series, base, end]);
  useEffect(() => {
    if (!year) return;
    const next = setTimeout(() => setYear(frames[frames.indexOf(year) + 1] ?? null), frames.length > 8 ? 650 : 950);
    return () => clearTimeout(next);
  }, [year, frames]);
  const wages = changeSince(series, base, end), prices = changeSince("prices", base, end);
  if (!costs || wages == null || prices == null) return <div className="state">Η σύγκριση μισθών και τιμών δεν είναι διαθέσιμη.</div>;
  const paySource = pay === "annual" ? costs.full_time_pay?.source : costs.sources.wages, change = (id: Cost) => changeSince(id, base, end)!;
  // What the rows show: the newest values, or those of the year that is playing.
  const now = (id: Cost) => (year ? changeSince(id, base, year) : null) ?? change(id), pays = (year ? changeSince(series, base, year) : null) ?? wages;
  const rows = [...known].sort((a, b) => change(b.id) - change(a.id));
  const low = Math.min(0, wages, ...rows.map((r) => change(r.id)), ...(year ? frames.flatMap((y) => [changeSince(series, base, y) ?? 0, ...rows.map((r) => changeSince(r.id, base, y) ?? 0)]) : [])), high = Math.max(0, wages, ...rows.map((r) => change(r.id)), ...(year ? frames.flatMap((y) => [changeSince(series, base, y) ?? 0, ...rows.map((r) => changeSince(r.id, base, y) ?? 0)]) : []));
  const at = (v: number) => ((v - low) / (high - low || 1)) * 100;
  const bar = (v: number) => ({ left: `${at(Math.min(0, v))}%`, width: `${at(Math.max(0, v)) - at(Math.min(0, v))}%` });
  const used = [...new Map([paySource, costs.sources[chosen.id]].flatMap((s) => (s ? [[s.label_el, s] as const] : []))).values()];
  const offered = KNOWN_BASES.filter(([y]) => years.includes(y)), others = years.filter((y) => !offered.some(([k]) => k === y)).reverse();
  return (
    <section className="hh" aria-labelledby="hh-costs">
      <h2 id="hh-costs">Τι αυξήθηκε περισσότερο; Οι μισθοί ή οι τιμές;</h2>
      <div className="seg hh-pay" role="group" aria-label="Ποιος μισθός συγκρίνεται με τις τιμές">
        {PAYS.map((p) => <button key={p} type="button" aria-pressed={p === pay} onClick={() => setPay(p)}>{PAY[p].name}</button>)}
      </div>
      <p className="lede" aria-live="polite">{opening(pay, base, end, wages, prices).map((t, i) => (i % 2 ? <strong key={i}>{t}</strong> : t))}</p>
      <div className="hh-base">
        <p>Μεταβολή από το <span className="pick">{base}<select aria-label="Έτος αφετηρίας" value={base} onChange={(e) => setBase(e.target.value)}>
          {offered.map(([y, why]) => <option key={y} value={y}>{why ? `${y} — ${why}` : y}</option>)}
          <optgroup label="Άλλο έτος">{others.map((y) => <option key={y} value={y}>{y}</option>)}</optgroup>
        </select></span></p>
        <p className="hh-note">Αφετηρία: μέσος όρος του {base}. Τελευταία στοιχεία: {period(end)}.</p>
      </div>
      {frames.length > 1 && <div className="hh-play">
        <button type="button" onClick={(e) => { setYear(year ? null : frames[0]); if (!year && innerWidth <= 700) e.currentTarget.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }}><i className={year ? "is-stop" : ""} aria-hidden="true" />{year ? "Σταμάτημα" : "Δες το χρονιά χρονιά"}</button>
        <span className="hh-year" aria-hidden="true">{year && <><b>{year}</b><span><i style={{ width: `${((frames.indexOf(year) + 1) / frames.length) * 100}%` }} /></span></>}</span>
      </div>}
      {asked && asked !== base && <p className="hh-note" role="status">Με αφετηρία το {asked} δεν υπάρχουν συγκρίσιμα στοιχεία. Δείχνουμε το {base}.</p>}
      <div className={year ? "hh-rows is-playing" : "hh-rows"}>
        <div className="hh-row hh-wages"><span className="hh-name">{payName}<small>{note}</small></span><span className="hh-plot" aria-hidden="true"><i style={bar(pays)} />{low < 0 && <s style={{ left: `${at(0)}%` }} />}</span><b>{signed(pays, 1)}%</b></div>
        <div role="group" aria-label="Διάλεξε τι θα συγκριθεί με τον μισθό">
          {rows.map((r) => (
            <CostRow key={r.id} cost={r} price={now(r.id)} wage={pays} payName={payName} base={base} at={at} on={r.id === chosen.id} pick={() => { clicked.current = true; pick(r.id); }} />
          ))}
          {unknown.map((r) => <button key={r.id} type="button" className="hh-row" disabled><span className="hh-name">{r.name}<small>χωρίς πλήρη στοιχεία για το {base}</small></span><span className="hh-plot" /><b>–</b></button>)}
        </div>
      </div>
      <Yours base={base} end={end} prices={prices} />
      <figure ref={chart} className="main-chart hh-chart">
        <figcaption>
          <div><h3>{payName} και {chosen.name.toLocaleLowerCase("el")}</h3><p>Ελλάδα, δείκτης, {pay === "annual" ? "" : "μέσος όρος "}{base}{"\u00a0=\u00a0100"}</p></div>
          <p className="keys"><span><i className="key key-EL" />{payName}</span><span><i className="key key-other" />{chosen.name}</span></p>
        </figcaption>
        <ChartCanvas input={input} className="main-canvas" label={`Από το ${base} έως ${period(end, true)}: ${payName} ${signed(wages, 1)}%, ${chosen.name} ${signed(change(chosen.id), 1)}%.`} />
        <div className="main-foot">
          <p>Πηγή: {used.map((s, i) => <span key={s.url}>{i > 0 && " · "}<a href={s.url} target="_blank" rel="noreferrer">{s.label_el}</a></span>)} · Υπολογισμοί MoneyMinority.</p>
          <a className="explore" href={href(slug(chosen.indicator ?? "wages"))}>{byId(chosen.indicator ?? "wages").name}, περισσότερα →</a>
        </div>
      </figure>
      <PayNote base={base} pay={pay} />
    </section>
  );
}

/** The reader's own pay: what it takes to buy the same after general inflation. Nothing is stored or sent. */
function Yours({ base, end, prices }: { base: string; end: string; prices: number }) {
  const [text, setText] = useState("1000"), id = useId(), v = Number(text.replace(/[.\s€]/g, "").replace(",", "."));
  const ok = v > 0 && v < 1e6;
  return (
    <div className="yours">
      <h3>Δοκίμασέ το με τον δικό σου μισθό</h3>
      <p><label htmlFor={id}>Αν το {base} έπαιρνες</label> <span className="yours-in"><input id={id} inputMode="numeric" autoComplete="off" maxLength={8} value={text} onChange={(e) => setText(e.target.value)} />€</span> καθαρά τον μήνα,</p>
      <p aria-live="polite">θα χρειαζόσουν <strong>{ok ? `${num(Math.round(v * (1 + prices / 100)), 0)} €` : "–"}</strong> για να αγοράζεις τα ίδια {end.length === 4 ? "το" : "το διάστημα"} {period(end)}.</p>
      <p className="hh-note">Υπολογισμός με τον γενικό πληθωρισμό. Το ποσό μένει στη συσκευή σου.</p>
    </div>
  );
}

/** One price. The difference from pay is coloured on the bar, and written in full on hover, focus or tap. */
function CostRow({ cost, price, wage, payName, base, at, on, pick }: { cost: (typeof COSTS)[number]; price: number; wage: number; payName: string; base: string; at: (v: number) => number; on: boolean; pick: () => void }) {
  const id = useId(), { anchor, box, open, show, hide, later } = usePopover<HTMLButtonElement>(true);
  const span = (from: number, to: number) => ({ left: `${at(from)}%`, width: `${at(to) - at(from)}%` });
  return (
    <div className="hh-item">
      <button ref={anchor} type="button" className="hh-row" aria-pressed={on} aria-describedby={id}
        onPointerEnter={(e) => { if (e.pointerType === "mouse") later(true, 250); }} onPointerLeave={(e) => { if (e.pointerType === "mouse") hide(); }}
        onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) show(); }} onBlur={hide} onClick={() => { pick(); show(); }}>
        <span className="hh-name">{cost.name}<small>{cost.note}</small></span>
        <span className={`hh-plot hh-${judgePrices(price, wage)}`} aria-hidden="true"><i style={span(Math.min(0, price), Math.max(0, price))} />
          {marks(price, wage).map((m) => <span key={m.kind + (m.to <= 0 ? "-" : "+")} className={`hh-${m.kind}`} style={span(m.from, m.to)} />)}{at(0) > 0 && <s style={{ left: `${at(0)}%` }} />}<em style={{ left: `${at(wage)}%` }} /></span>
        <b>{signed(price, 1)}%</b>
      </button>
      <span ref={box} id={id} role="tooltip" popover="manual" className={`tip-box hh-tip${open ? " is-open" : ""}`}>
        <span>Μεταβολή από το {base}</span>
        <span className="tip-row"><span>{cost.name}</span><b>{signed(price, 1)}%</b></span>
        <span className="tip-row"><span>{payName}</span><b>{signed(wage, 1)}%</b></span>
        <span className="tip-row"><span>Διαφορά</span><b>{signed(price - wage, 1)} π.μ.</b></span>
      </span>
    </div>
  );
}

/** Why hourly and yearly pay do not move together. Always over the same whole years, whichever of the two the page shows. */
function PayNote({ base, pay }: { base: string; pay: Pay }) {
  const last = lastPeriod("annual"), sources = [{ name: "Ετήσιος μισθός", s: costs?.full_time_pay?.source }, { name: "Ωρομίσθιο", s: costs?.sources.wages }];
  if (pay === "hourly") sources.reverse(); // the one on the page comes first
  const [hourly, annual, prices] = (["wages", "salary", "prices"] as const).map((id) => changeSince(id, base, last));
  if (!costs || !last) return null;
  const row = (name: string, v: number) => <tr key={name}><th scope="row">{name}</th><td>{signed(v, 1)}%</td></tr>;
  return (
    <details className="about pay-note">
      <summary><h2>Γιατί διαφέρει το ωρομίσθιο από τον ετήσιο μισθό;</h2></summary>
      <div>
        <h3>Τι μετράει το καθένα;</h3><p>Το ωρομίσθιο δείχνει πώς μεταβάλλεται η μέση μικτή αμοιβή ανά ώρα εργασίας. Ο ετήσιος μισθός δείχνει τις μέσες μικτές ετήσιες αποδοχές ενός μισθωτού, με τις αποδοχές μερικής απασχόλησης προσαρμοσμένες σε ισοδύναμο πλήρους απασχόλησης.</p>
        <h3>Γιατί δεν αυξάνονται το ίδιο;</h3><p>Οι δύο δείκτες προέρχονται από διαφορετικές στατιστικές, καλύπτουν διαφορετικό εύρος οικονομικών δραστηριοτήτων και χρησιμοποιούν διαφορετικό τρόπο υπολογισμού. Η εξέλιξη του ωρομισθίου επηρεάζεται επίσης από τις ώρες εργασίας και τη σύνθεση της απασχόλησης.</p>
        <h3>Γιατί αλλάζει η τελευταία διαθέσιμη περίοδος;</h3><p>Ο ετήσιος μισθός δημοσιεύεται μία φορά τον χρόνο, ενώ το ωρομίσθιο κάθε τρίμηνο. Σε κάθε επιλογή, οι μισθοί και οι τιμές συγκρίνονται για την ίδια χρονική περίοδο.</p>
        <h3>Τι δείχνουν για τα ίδια έτη;</h3>
        <div>{hourly != null && annual != null && prices != null ? <>
          <table className="past"><caption>Από το {base} έως το {last}, μέσοι όροι έτους</caption><tbody>{row("Ωρομίσθιο", hourly)}{row("Ετήσιος μισθός πλήρους απασχόλησης", annual)}{row("Τιμές", prices)}</tbody></table>
        </> : <p>Ο ετήσιος μισθός φτάνει έως το {last}, οπότε με αφετηρία το {base} δεν υπάρχει νεότερο έτος για σύγκριση. Διάλεξε παλιότερη αφετηρία.</p>}
          <p>Πηγές: {sources.map((x, i) => x.s && <span key={x.name}>{i > 0 && " · "}{x.name}: <a href={x.s.url} target="_blank" rel="noreferrer">{x.s.label_el}</a></span>)}</p></div>
      </div>
    </details>
  );
}

/** Shares of the population next to the euro area, for the latest year that both have. */
function Hardships() {
  if (!hardship) return null;
  const { year, indicators } = hardship, show = (v: number) => `${num(v, 1)}%`;
  const rows = HARDSHIPS.flatMap((h) => {
    const v = indicators[h.id]?.values, el = v?.EL?.[year], other = v?.EA?.[year];
    return el == null || other == null ? [] : [{ ...h, el, other, decimals: 1, show, unit: (n: number) => (Math.abs(n) === 1 ? "ποσοστιαία μονάδα" : "ποσοστιαίες μονάδες") }];
  });
  const source = rows.length ? indicators[rows[0].id].source : null;
  return source && (
    <section className="versus" id="hardship" aria-labelledby="hh-hard">
      <h2 id="hh-hard">Πόσοι τα βγάζουν δύσκολα πέρα;</h2>
      <p className="versus-sub">Ποσοστό του πληθυσμού, έρευνα του {year}. Πάτησε σε μια γραμμή για να δεις πώς άλλαξε στον χρόνο.</p>
      <p className="versus-keys" aria-hidden="true"><span><i className="dot dot-EL" />Ελλάδα</span><span><i className="dot dot-EA" />Ευρωζώνη</span></p>
      <Dumbbell rows={rows} name="Ευρωζώνη" detail={(id) => <Past id={id} />} />
      <p className="db-none">Πηγή: <a href={source.url} target="_blank" rel="noreferrer">{source.label_el}</a></p>
    </section>
  );
}

/** How one share moved, Greece and the euro area, from the first year of each. The same series as the latest values in the row. */
function Past({ id }: { id: string }) {
  const { name, note } = HARDSHIPS.find((h) => h.id === id)!, { source, flags } = hardship!.indicators[id];
  const input = useMemo<ChartInput>(() => {
    const ind = byId("poverty_risk"); // the same unit, scale and survey
    return { ind, spec: ind.views[0], geos: [], years: 0, lines: (["EL", "EA"] as const).map((geo) => ({ geo, name: geoName(geo), pts: history(id, geo) })) };
  }, [id]);
  const text = input.lines!.map((l) => { const a = l.pts[0], b = lastPoint(l.pts)!; return `${l.name}: ${figure(a.v, input.spec)} το ${a.p}, ${figure(b.v, input.spec)} το ${b.p}`; }).join(". ");
  const marks = markText(flags, (g, y) => g !== "EU27" && y !== history(id, g as "EL")[0]?.p), [el, ea] = input.lines!.map((l) => l.pts[0].p);
  return (
    <figure className="hh-past">
      <figcaption><p>{name}: {note}. Ποσοστό του πληθυσμού, ετήσια στοιχεία.</p>{KEYS}</figcaption>
      <ChartCanvas input={input} className="hh-past-canvas" height={280} label={`${name}. ${text}.`} />
      <p className="hh-note">Πηγή: <a href={source.url} target="_blank" rel="noreferrer">Eurostat, EU-SILC ({source.url.match(/view\/([^/]+)/)?.[1]})</a>.{el !== ea && ` Η σειρά της Ευρωζώνης αρχίζει το ${ea}.`} {marks}</p>
    </figure>
  );
}
