/** Where Greece is worse off than the euro area: those stretches of its line are drawn in red. Used on "Νοικοκυριά" only. */
import type { Point } from "./data";

/** Stretches of time where the first line is below the second, for measures where higher is better. A change of side counts from the point where the drawn lines cross. A missing value is never worse. */
export function stretchesBelow(line: Point[], other: Point[]): [number, number][] {
  const theirs = new Map(other.map((p) => [p.p, p.v]));
  const gaps = line.map((p) => { const o = theirs.get(p.p); return { t: p.t, gap: p.v == null || o == null ? null : p.v - o }; });
  const out: [number, number][] = [];
  for (let i = 1; i < gaps.length; i++) {
    const a = gaps[i - 1], b = gaps[i];
    if (a.gap == null || b.gap == null || (a.gap >= 0 && b.gap >= 0)) continue;
    const cross = a.t + (a.gap / (a.gap - b.gap)) * (b.t - a.t);
    const from = a.gap < 0 ? a.t : cross, to = b.gap < 0 ? b.t : cross, last = out.at(-1);
    if (last && last[1] === from) last[1] = to; else out.push([from, to]);
  }
  return out;
}
