/** What a comparison means, and which parts of a bar show it. Rules by the owner; anything without a rule is neutral. */
export type Interpretation = "higher_is_favorable" | "lower_is_favorable" | "neutral";
export type Tone = "favorable" | "unfavorable" | "neutral";

/** For Greece next to another country. Pass the values as shown, so that equal numbers on the page are neutral. */
export function judge(rule: Interpretation = "neutral", greece: number, other: number): Tone {
  if (rule === "neutral" || greece === other) return "neutral";
  return greece > other === (rule === "higher_is_favorable") ? "favorable" : "unfavorable";
}
/** In words, because colour must not be the only signal. */
export const TONE_WORDS: Record<Tone, string> = { favorable: "Ευνοϊκότερη επίδοση της Ελλάδας", unfavorable: "Δυσμενέστερη επίδοση της Ελλάδας", neutral: "Ουδέτερη σύγκριση" };

/** Differences up to half a point stay grey. A choice for a calmer chart, not a claim that they do not matter. */
export const NEUTRAL_ZONE = 0.5;
/** Prices next to hourly pay, both in percent since the base year and unrounded. */
export function judgePrices(price: number, wage: number): Tone {
  const d = price - wage, edge = NEUTRAL_ZONE + 1e-9; // 32.4 - 31.9 is not exactly 0.5 for a computer
  return d > edge ? "unfavorable" : d < -edge ? "favorable" : "neutral";
}

/** `bar` colours a part of the measured bar, `gap` fills the empty space between its end and the wage line. */
export interface Mark { kind: "bar" | "gap"; from: number; to: number }
/**
 * The stretch between the price and the wage line. The bar itself always runs from zero to the price.
 * When prices rose less than pay the bar stays grey, except where both fell and the bar goes past the wage line.
 */
export function marks(price: number, wage: number): Mark[] {
  const tone = judgePrices(price, wage);
  if (tone === "neutral") return [];
  const lo = Math.min(price, wage), hi = Math.max(price, wage), start = Math.min(0, price), end = Math.max(0, price);
  const all: Mark[] = [{ kind: "gap", from: lo, to: Math.min(hi, start) }, { kind: "bar", from: Math.max(lo, start), to: Math.min(hi, end) }, { kind: "gap", from: Math.max(lo, end), to: hi }];
  return all.filter((m) => m.to > m.from && !(m.kind === "bar" && tone === "favorable" && wage > 0));
}
