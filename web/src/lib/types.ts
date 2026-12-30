/** Shape of the files the Python pipeline writes. See DATA_DICTIONARY.md. */
/** "EL", "EA" or another EU country code. */
export type Geo = string;
export type Transformation = "original" | "yoy_pct" | "yoy_pct_avg3" | "qoq_pct" | "mom_pct" | "change" | "change_1y" | "rolling_avg_3" | "rolling_sum_12" | "index_100";
export type Observation = [period: string, value: number | null, flag?: string];
export interface Headline { period: string; value: number; previous_period: string | null; previous: number | null; change: number | null }
interface Meta {
  id: string; name_el: string; explanation_el: string; why_it_matters_el: string; source_url: string; /** The source as visitors should read it, when the provider alone would be wrong. */ source_label_el?: string; /** Calculated from two published series. */ computed?: boolean;
  retrieval: { provider: string; dataset?: string; flow?: string };
  frequency: "A" | "Q" | "M" | "IRREGULAR"; seasonal_adjustment: string;
  headline: Transformation; headline_values: Partial<Record<Geo, Headline>>; transformations: Transformation[];
  next_release_by: Partial<Record<Geo, string | null>>; retrieved_at: string;
}
export interface DataFile extends Meta {
  series: Record<string, Observation[]>;
  derived: Partial<Record<Transformation, Record<string, Observation[]>>> & Record<string, Record<string, Observation[]>>;
}
/** Metadata and the recent headline series. Built by data-summary.ts. */
export interface Summary extends Meta { /** Marks of the source on yearly values, by area and year: p provisional, e estimated, b break. Not the break where the series starts. */ marks?: Record<string, Record<string, string>>; recent: Record<string, Observation[]>; /** The same for a chart that opens on another view. */ line?: { view: Transformation; recent: Record<string, Observation[]> }; /** Other countries that can be compared. */ countries: string[]; comparison?: Comparison }
/** Other EU countries, one file per indicator. Columns follow `periods`; null is a missing value. */
/** Every country at the latest Greek period. */
export interface Comparison { view: Transformation; period: string; values: Record<string, number>; missing: string[]; /** Added by data-summary.ts: areas whose newest period in common with Greece is another one. */ shared?: Record<string, { period: string; el: number; other: number }> }
export interface CountryFile { comparison: Comparison; id: string; periods: string[]; /** Greek sentences about breaks and definitions. */ common_notes: string[]; notes: Record<string, string[]>; values: Partial<Record<Transformation, Record<string, (number | null)[]>>> }
/** Quarterly indices for Greece on one base year. "change" is the rise since then, in percent, at "period". */
export interface Costs { base: string; period: string; periods: string[]; values: Record<string, (number | null)[]>; change: Record<string, number>; sources: Record<string, { label_el: string; url: string }>; /** Yearly averages by year, each on its own scale. Whole years only. */ annual?: Record<string, Record<string, number>>; /** Average annual pay of a full-time employee in euro, by year. "change" and "prices_change" cover the same years, from the base to "year". */ full_time_pay?: { year: string | number; values: Record<string, number>; change: number; prices_change: number; source?: { label_el: string; url: string } } }
interface Share { values: Record<string, Record<string, number | null>>; flags?: Record<string, Record<string, string>>; source: { label_el: string; url: string } }
/** Yearly shares of the population from the survey on income and living conditions. "year" is the latest one that every row has. */
export interface HardshipFile { year: string; indicators: Record<string, Share & { /** Other EU countries by year. */ countries?: Record<string, Record<string, number | null>> }> }
/** In the page: instead of every year of every country, the newest year that each area has in common with Greece. Made by data-summary.ts. */
export interface Hardship { year: string; indicators: Record<string, Share & { comparison: Record<string, { period: string; el: number; other: number }> }> }
/** Dates of past Greek recessions and the series of the recession page that are no indicators of the site. */
export interface Monitor { recessions: { from: string; to: string | null; depth_pct: number }[]; gdp_until: string; retrieved_at: string; indicators: Record<string, { frequency: "Q" | "M"; period: string; value: number; decimals: number; computed: boolean; source: { label_el: string; url: string }; series: Observation[] }> }
export interface Status { last_successful_update: string }
