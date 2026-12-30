/** Greek number and date formatting. The only place that turns values into text. */
export type Unit = "percent" | "points" | "index" | "thousand" | "meur" | "nights" | "pp" | "eur";

const nf = (d: number) => new Intl.NumberFormat("el-GR", { minimumFractionDigits: d, maximumFractionDigits: d });
const cache = new Map<number, Intl.NumberFormat>();
export function num(v: number, decimals = 1): string {
  if (!cache.has(decimals)) cache.set(decimals, nf(decimals));
  const rounded = Number(v.toFixed(decimals));
  return cache.get(decimals)!.format(Object.is(rounded, -0) ? 0 : rounded).replace("-", "−");
}
export const signed = (v: number, d = 1) => (Number(v.toFixed(d)) > 0 ? "+" : "") + num(v, d);

export function value(v: number | null | undefined, unit: Unit, d = 1): string {
  if (v == null) return "–";
  if (unit === "percent") return `${num(v, d)}%`;
  if (unit === "meur") return `${num(v / 1000, 1)} δισ. €`;
  if (unit === "pp") return `${num(v, d)} π.μ.`;
  if (unit === "eur") return `${num(v, d)}${NB}€`;
  if (unit === "nights") return `${num(v / 1e6, d)} εκατ.`;
  if (unit === "thousand") return `${num(v, 0)} χιλ.`;
  return num(v, d);
}

/** With a sign when the figure is itself a rate of change. */
export const figure = (v: number | null | undefined, s: { unit: Unit; decimals: number; growth?: boolean }) => (s.growth && v != null && Number(v.toFixed(s.decimals)) > 0 ? "+" : "") + value(v, s.unit, s.decimals);

const SHORT = ["Ιαν.", "Φεβ.", "Μάρ.", "Απρ.", "Μάι.", "Ιούν.", "Ιούλ.", "Αύγ.", "Σεπ.", "Οκτ.", "Νοέ.", "Δεκ."];
const FULL = ["Ιανουάριος", "Φεβρουάριος", "Μάρτιος", "Απρίλιος", "Μάιος", "Ιούνιος", "Ιούλιος", "Αύγουστος", "Σεπτέμβριος", "Οκτώβριος", "Νοέμβριος", "Δεκέμβριος"];
const GEN = ["Ιανουαρίου", "Φεβρουαρίου", "Μαρτίου", "Απριλίου", "Μαΐου", "Ιουνίου", "Ιουλίου", "Αυγούστου", "Σεπτεμβρίου", "Οκτωβρίου", "Νοεμβρίου", "Δεκεμβρίου"];

const NB = "\u00a0"; // compact dates never break across lines
/** For drawings, which never wrap and may meet a font that shows the joiner. */
export const drawn = (s: string) => s.replaceAll("\u2060", "");
const DASH = "–\u2060"; // browsers would still break after the dash without the word joiner
/**
 * "2026-Q3" | "2026-11" | "2026-12-23" to Greek. Everything on screen and in images uses the compact form, "Ιούλ. – Σεπ. 2026".
 * `long` writes the months in full, for screen readers and the methodology. Quarters are written as their months, because few
 * readers know which months "Q3" covers.
 */
export function period(p: string, long = false): string {
  if (/^\d{4}$/.test(p)) return p;
  const q = p.match(/^(\d{4})-Q(\d)$/);
  if (q) { const names = long ? FULL : SHORT, first = (+q[2] - 1) * 3; return [names[first], long ? "έως" : DASH, names[first + 2], q[1]].join(long ? " " : NB); }
  const [y, m, d] = p.split("-");
  const i = Number(m) - 1;
  if (d) return [Number(d), long ? GEN[i] : SHORT[i], y].join(long ? " " : NB);
  return [long ? FULL[i] : SHORT[i], y].join(long ? " " : NB);
}

/** The last month of a period, for the two ends of a small time axis: "2026-Q3" is "Σεπ. 2026". */
export const endMonth = (p: string) => period(p.replace(/-Q(\d)$/, (_, q) => `-${String(+q * 3).padStart(2, "0")}`));

/** The months a value covers: three for a 3-month average, twelve for a yearly total. A survey is named, because its incomes are of the year before. */
export function when(p: string, { view, year, survey }: { view: string; year?: boolean; survey?: boolean }, long = false): string {
  if (survey) return `έρευνα${long ? " του " : NB}${p}`;
  const upTo = (month: number) => (long ? `12 μήνες έως ${FULL[month - 1].slice(0, -1)} ${p.slice(0, 4)}` : `12${NB}μήνες έως${NB}${SHORT[month - 1]}${NB}${p.slice(0, 4)}`);
  if (year && p.includes("-Q")) return upTo(+p.slice(-1) * 3);
  if (view === "rolling_sum_12") return upTo(+p.slice(5));
  if (view !== "yoy_pct_avg3") return period(p, long);
  const [y, m] = p.split("-").map(Number), names = long ? FULL : SHORT, first = (m + 9) % 12;
  return [names[first], ...(m < 3 ? [y - 1] : []), long ? "έως" : DASH, names[m - 1], y].join(long ? " " : NB);
}

/** Start of the period, UTC. */
export function time(p: string): number {
  const q = p.match(/^(\d{4})-Q(\d)$/);
  if (q) return Date.UTC(+q[1], (+q[2] - 1) * 3, 1);
  const [y, m, d] = p.split("-").map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

/** Leaves abbreviations such as "ΕΕ" alone. */
export const lowerFirst = (s: string) => (/^\p{Lu}{2}/u.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
export const normalize = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ς/g, "σ");
