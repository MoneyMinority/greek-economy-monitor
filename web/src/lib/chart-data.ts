/** What a chart shows, without the drawing library. */
import { between, clip, series, type Geo, type Point, type Window } from "./data";
import type { Indicator, ViewSpec } from "./indicators";

/** A named stretch of time behind the lines, from and to in UTC milliseconds. */
export interface Shade { from: number; to: number; name: string }
export interface ChartInput { ind: Indicator; spec: ViewSpec; geos: Geo[]; years: number; /** Own dates; replaces `years`. */ window?: Window; /** Ready lines that are not countries, such as wages next to prices. The key picks the colour. */ lines?: { geo: Geo; name: string; pts: Point[] }[]; /** Draw the indicator's event notes. */ notes?: boolean; /** Grey stretches behind the lines, such as recessions. */ shades?: Shade[]; /** Two lines with the average of this year at 100: the tooltip also gives their changes since then. */ since?: string; /** Small chart: two dates, few grid lines, no names on the lines. */ mini?: boolean }
export function chartSeries({ ind, spec, geos, years, window: w, lines }: ChartInput): { geo: Geo; name?: string; pts: Point[] }[] {
  if (lines) return lines;
  return geos.map((geo) => ({ geo, pts: w ? between(series(ind.id, geo, spec.view), w, ind.step) : clip(series(ind.id, geo, spec.view), years, ind.step) })).filter((s) => s.pts.some((p) => p.v != null));
}

/** Largest value drawn when a single spike would flatten everything else. */
export function spikeLimit(input: ChartInput): { limit: number; clipped: Point[] } | null {
  const cap = input.spec.growth ? input.ind.clipGrowth : undefined;
  if (!input.ind.clipSpikes && !cap) return null;
  const all = chartSeries(input).flatMap((s) => s.pts).filter((p) => p.v != null);
  if (cap) { const over = all.filter((p) => p.v! > cap).sort((a, b) => b.v! - a.v!); return over.length ? { limit: cap, clipped: over } : null; }
  const v = all.map((p) => p.v!).sort((a, b) => a - b);
  const p98 = v[Math.floor(v.length * 0.98)];
  if (!v.length || v[v.length - 1] < p98 * 1.8) return null;
  const step = 5 * 10 ** Math.floor(Math.log10(p98));
  const limit = Math.ceil((p98 * 1.05) / step) * step;
  const clipped = all.filter((p) => p.v! > limit).sort((a, b) => b.v! - a.v!);
  return { limit, clipped };
}
