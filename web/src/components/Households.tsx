/** Households: what rose more, pay or prices, then income and saving. Every number comes from the pipeline. */
import { useEffect, useMemo, useRef } from "react";
import type { ChartInput } from "../lib/chart-data";
import { num, period, signed } from "../lib/format";
import { COSTS, costs, HARDSHIPS, hardship, line, type Cost } from "../lib/households";
import { byId, slug } from "../lib/indicators";
import type { Costs } from "../lib/types";
import { href, useStored } from "../lib/navigation";
import { ChartCanvas } from "./ChartCanvas";
import { Tile } from "./Charts";
import { Dumbbell } from "./Versus";

const MORE = ["wages", "hicp_inflation", "food_inflation", "house_prices", "unemployment_rate", "consumer_confidence"];

/**
 * Written by rule from the data, so it stays true when they change. Hourly and yearly pay can point in different
 * directions, so the text always gives both and never says that "wages" as such beat prices.
 */
export function verdict({ base, change, full_time_pay: pay }: Costs): string {
  const move = (x: number) => (x >= 0 ? `ανέβηκαν ${num(x, 1)}%` : `έπεσαν ${num(-x, 1)}%`);
  const first = `Από το ${base} οι τιμές ${move(change.prices)} και οι μισθοί ανά ώρα ${move(change.wages)}.`;
  if (!pay) return first;
  const side = (a: number, b: number) => Math.sign(a - b), now = side(pay.change, pay.prices_change), but = now !== side(change.wages, change.prices) ? ", όμως, " : " ";
  const than = now < 0 ? "λιγότερο από τις τιμές" : now > 0 ? "περισσότερο από τις τιμές" : "όσο και οι τιμές";
  if (pay.change < 0) return `${first} Οι ετήσιοι μισθοί πλήρους απασχόλησης ${move(pay.change)} έως το ${pay.year}.`;
  return `${first} Οι ετήσιοι μισθοί πλήρους απασχόλησης${but}ανέβηκαν ${than}: ${num(pay.change, 1)}% έναντι ${num(pay.prices_change, 1)}% έως το ${pay.year}.`;
}

export function Households() {
  return (
    <div className="wrap charts households">
      <h1>Νοικοκυριά</h1>
      <p className="lede">Φτάνουν τα χρήματα για όσα ακρίβυναν; Μισθοί, τιμές, εισόδημα και αποταμίευση στην Ελλάδα.</p>
      <WagesAndPrices />
      <section className="eco-group" aria-labelledby="hh-income">
        <h2 id="hh-income">Τι μένει στο νοικοκυριό</h2>
        <p className="keys hh-keys"><span><i className="key key-EL" />Ελλάδα</span><span><i className="key key-EA" />Ευρωζώνη</span><span><i className="key key-lag" />Σε χειρότερη θέση από την Ευρωζώνη</span></p>
        <div className="eco-grid"><Tile ind={byId("real_income")} years={20} /><Tile ind={byId("household_saving_rate")} years={20} redBelow /></div>
      </section>
      <Hardships />
      <details className="about">
        <summary><h2>Πώς διαβάζονται αυτά τα στοιχεία;</h2></summary>
        <div>
          <h3>Οι μισθοί</h3><p>Είναι μέσοι όροι, πριν από φόρους και εισφορές. Ο μισθός ανά ώρα και ο ετήσιος μισθός προέρχονται από διαφορετικές στατιστικές και δεν κινούνται πάντα μαζί. Κανένας από τους δύο δεν δείχνει τι παίρνει κάθε εργαζόμενος.</p>
          <h3>Οι τιμές</h3><p>Αφετηρία είναι ο μέσος όρος του {costs?.base ?? "2021"}. Τότε οι μισθοί ήταν ακόμη χαμηλότεροι από το 2009, οπότε με παλιότερη αφετηρία η εικόνα αλλάζει. Διαφορές μίας ή δύο μονάδων δεν έχουν σημασία. Τα ενοίκια είναι όσα πληρώνουν όλοι οι ενοικιαστές και όχι όσα ζητούν οι νέες αγγελίες. Οι τιμές διαμερισμάτων βασίζονται σε εκτιμήσεις τραπεζών.</p>
          <h3>Το εισόδημα και οι δυσκολίες</h3><p>Το εισόδημα είναι μέσος όρος για όλη τη χώρα, οπότε δεν δείχνει πώς μοιράζεται. Τα ελληνικά στοιχεία από το 2024 είναι προσωρινά και μπορεί να αλλάξουν. Οι δυσκολίες βγαίνουν από έρευνα σε νοικοκυριά. Στην έρευνα του 2025 το έκτακτο έξοδο ήταν περίπου 500 € στην Ελλάδα. Το ποσό διαφέρει από χώρα σε χώρα.</p>
        </div>
      </details>
      <nav className="related" aria-label="Σχετικοί δείκτες"><h2>Σχετικοί δείκτες</h2><p>{MORE.map((id) => <a key={id} href={href(slug(id))}>{byId(id).name}</a>)}</p></nav>
    </div>
  );
}

function WagesAndPrices() {
  const [picked, pick] = useStored<Cost>("household-cost", "prices");
  const chart = useRef<HTMLElement>(null), clicked = useRef(false);
  // After a click, bring the chart into view if it is below the fold.
  useEffect(() => { if (clicked.current) chart.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [picked]);
  const chosen = COSTS.find((c) => c.id === picked) ?? COSTS[0];
  const input = useMemo<ChartInput>(() => {
    const ind = byId("wages"), spec = ind.views.find((v) => v.view === "index_100")!;
    return { ind, spec, geos: [], years: 0, lines: [{ geo: "EL", name: "Μισθοί ανά ώρα", pts: line("wages") }, { geo: "other", name: chosen.name, pts: line(chosen.id) }] };
  }, [chosen]);
  if (!costs) return <div className="state">Η σύγκριση μισθών και τιμών δεν είναι διαθέσιμη.</div>;
  const { change, base, sources } = costs, wages = change.wages;
  const rows = COSTS.filter((c) => change[c.id] != null).sort((a, b) => change[b.id] - change[a.id]);
  const low = Math.min(0, wages, ...rows.map((r) => change[r.id])), high = Math.max(0, wages, ...rows.map((r) => change[r.id]));
  const at = (v: number) => ((v - low) / (high - low || 1)) * 100;
  const bar = (v: number) => ({ left: `${at(Math.min(0, v))}%`, width: `${at(Math.max(0, v)) - at(Math.min(0, v))}%` });
  const used = [...new Map(["wages", chosen.id].map((k) => [sources[k]?.label_el, sources[k]])).values()].filter(Boolean);
  return (
    <section className="hh" aria-labelledby="hh-costs">
      <h2 id="hh-costs">Τι ανέβηκε περισσότερο από το {base};</h2>
      <p className="lede">{verdict(costs)}</p>
      <p className="hh-note">Μεταβολή από τον μέσο όρο του {base}. Τελευταία στοιχεία: {period(costs.period, true)}.</p>
      <div className="hh-rows">
        <div className="hh-row hh-wages"><span className="hh-name">Μισθοί ανά ώρα<small>πριν από φόρους</small></span><span className="hh-plot" aria-hidden="true"><i style={bar(wages)} /></span><b>{signed(wages, 1)}%</b></div>
        <div role="group" aria-label="Διάλεξε τι θα συγκριθεί με τους μισθούς">
          {rows.map((r) => (
            <button key={r.id} type="button" className="hh-row" aria-pressed={r.id === chosen.id} onClick={() => { clicked.current = true; pick(r.id); }}>
              <span className="hh-name">{r.name}<small>{r.note}</small></span>
              <span className="hh-plot" aria-hidden="true"><i style={bar(change[r.id])} /><em style={{ left: `${at(wages)}%` }} /></span>
              <b>{signed(change[r.id], 1)}%</b>
            </button>
          ))}
        </div>
      </div>
      <figure ref={chart} className="main-chart hh-chart">
        <figcaption>
          <div><h3>Μισθοί ανά ώρα και {chosen.name.toLocaleLowerCase("el")}</h3><p>Ελλάδα, δείκτης, μέσος όρος {base} = 100</p></div>
          <p className="keys"><span><i className="key key-EL" />Μισθοί ανά ώρα</span><span><i className="key key-other" />{chosen.name}</span></p>
        </figcaption>
        <ChartCanvas input={input} className="main-canvas" label={`Από το ${base} έως ${period(costs.period, true)}: μισθοί ανά ώρα ${signed(wages, 1)}%, ${chosen.name} ${signed(change[chosen.id], 1)}%.`} />
        <div className="main-foot">
          <p>Πηγή: {used.map((s, i) => <span key={s.url}>{i > 0 && " · "}<a href={s.url} target="_blank" rel="noreferrer">{s.label_el}</a></span>)} · Υπολογισμοί MoneyMinority.</p>
          <a className="explore" href={href(slug(chosen.indicator ?? "wages"))}>{byId(chosen.indicator ?? "wages").name}, περισσότερα →</a>
        </div>
      </figure>
    </section>
  );
}

/** Shares of the population next to the euro area, for the latest year that both have. */
function Hardships() {
  if (!hardship) return null;
  const { year, indicators } = hardship, show = (v: number) => `${num(v, 1)}%`;
  const rows = HARDSHIPS.flatMap((h) => {
    const v = indicators[h.id]?.values, el = v?.EL?.[year], other = v?.EA?.[year];
    return el == null || other == null ? [] : [{ ...h, el, other, decimals: 1, show, worse: Number(el.toFixed(1)) > Number(other.toFixed(1)), unit: (n: number) => (Math.abs(n) === 1 ? "ποσοστιαία μονάδα" : "ποσοστιαίες μονάδες") }];
  });
  const source = rows.length ? indicators[rows[0].id].source : null;
  return source && (
    <section className="versus" aria-labelledby="hh-hard">
      <h2 id="hh-hard">Πόσοι τα βγάζουν δύσκολα πέρα;</h2>
      <p className="versus-sub">Ποσοστό του πληθυσμού, {year}. Τα στοιχεία βγαίνουν μία φορά τον χρόνο.</p>
      <p className="versus-keys" aria-hidden="true"><span><i className="dot dot-EL" />Ελλάδα</span><span><i className="dot dot-EA" />Ευρωζώνη</span>{rows.some((r) => r.worse) && <span><i className="key key-lag" />Σε χειρότερη θέση από την Ευρωζώνη</span>}</p>
      <Dumbbell rows={rows} name="Ευρωζώνη" />
      <p className="db-none">Πηγή: <a href={source.url} target="_blank" rel="noreferrer">{source.label_el}</a></p>
    </section>
  );
}
