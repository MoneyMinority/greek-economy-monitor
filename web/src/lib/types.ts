/** Shape of the files the Python pipeline writes. See DATA_DICTIONARY.md. */
/** "EL", "EA" or another EU country code. */
export type Geo = string;
export type Transformation = "original" | "yoy_pct" | "yoy_pct_avg3" | "qoq_pct" | "mom_pct" | "change" | "change_1y" | "rolling_avg_3" | "rolling_sum_12" | "index_100";
export type Observation = [period: string, value: number | null, flag?: string];
export interface Headline { period: string; value: number; previous_period: string | null; previous: number | null; change: number | null }
interface Meta {
  id: string; name_el: string; explanation_el: string; why_it_matters_el: string; source_url: string; /** The source as visitors should read it, when the provider alone would be wrong. */ source_label_el?: string; /** Calculated from two published series. */ computed?: boolean;
  retrieval: { provider: string; dataset?: string; flow?: string };
  frequency: "Q" | "M" | "IRREGULAR"; seasonal_adjustment: string;
  headline: Transformation; headline_values: Partial<Record<Geo, Headline>>; transformations: Transformation[];
  next_release_by: Partial<Record<Geo, string | null>>; retrieved_at: string;
}
export interface DataFile extends Meta {
  series: Record<string, Observation[]>;
  derived: Partial<Record<Transformation, Record<string, Observation[]>>> & Record<string, Record<string, Observation[]>>;
}
/** Metadata and the recent headline series. Built by data-summary.ts. */
export interface Summary extends Meta { recent: Record<string, Observation[]>; /** The same for a chart that opens on another view. */ line?: { view: Transformation; recent: Record<string, Observation[]> }; /** Other countries that can be compared. */ countries: string[]; comparison?: Comparison }
/** Other EU countries, one file per indicator. Columns follow `periods`; null is a missing value. */
/** Every country at the latest Greek period. */
export interface Comparison { view: Transformation; period: string; values: Record<string, number>; missing: string[] }
export interface CountryFile { comparison: Comparison; id: string; periods: string[]; /** Greek sentences about breaks and definitions. */ common_notes: string[]; notes: Record<string, string[]>; values: Partial<Record<Transformation, Record<string, (number | null)[]>>> }
export interface Status { last_successful_update: string }
