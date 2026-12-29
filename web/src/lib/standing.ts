/** Whether Greece is worse off than the euro area right now. Then Greece is drawn in red instead of blue. */
import { series, type Geo } from "./data";
import type { Indicator, ViewSpec } from "./indicators";

/** Rounded as shown, so two equal numbers on the page never count as a difference. */
export function isWorse(el: number, other: number, better: Indicator["better"], decimals: number): boolean {
  const gap = Number(el.toFixed(decimals)) - Number(other.toFixed(decimals));
  return better === "up" ? gap < 0 : better === "down" ? gap > 0 : false;
}

/** Compares the latest period that both have, in the view that is drawn. False when there is nothing to compare. */
export function lags(ind: Indicator, spec: ViewSpec, other: Geo = "EA"): boolean {
  const theirs = new Map(series(ind.id, other, spec.view).filter((p) => p.v != null).map((p) => [p.p, p.v!]));
  const last = series(ind.id, "EL", spec.view).filter((p) => p.v != null && theirs.has(p.p)).at(-1);
  return last ? isWorse(last.v!, theirs.get(last.p)!, ind.better, spec.decimals) : false;
}
