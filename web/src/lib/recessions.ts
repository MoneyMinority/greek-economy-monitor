/** Past Greek recessions, dated by research/recession/export_recessions.py from quarterly GDP. There are no official dates. */
import dated from "./recessions.json";
import type { Shade } from "./chart-data";
import { END, series, type Point } from "./data";
import { time } from "./format";
import type { Indicator } from "./indicators";

/** First day after a quarter. */
const after = (q: string) => { const d = new Date(time(q)); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 3, 1); };
/** `to` is null while GDP has not turned up again. */
export const RECESSIONS: Shade[] = (dated.recessions as { from: string; to: string | null }[]).map((r) => {
  const a = r.from.slice(0, 4), b = r.to?.slice(0, 4);
  return { from: time(r.from), to: r.to ? after(r.to) : END, name: !b ? `από το ${a}` : a === b ? a : `${a} έως ${b}` };
});

export const YEARS = 20;
export const shown = RECESSIONS.filter((r) => r.from > END - YEARS * 365.25 * 864e5);

export interface Then { name: string; start: Point; low: Point }
/** Every recession on the chart: the first value inside it and the lowest one. Read from the series, never typed in. */
export function episodes(ind: Indicator): Then[] {
  const s = series(ind.id, "EL", ind.views[0].view);
  return shown.flatMap(({ name, from, to }) => {
    const w = s.filter((p) => p.v != null && p.t >= from && p.t < to);
    return w.length ? [{ name, start: w[0], low: w.reduce((a, b) => (b.v! < a.v! ? b : a)) }] : [];
  });
}
