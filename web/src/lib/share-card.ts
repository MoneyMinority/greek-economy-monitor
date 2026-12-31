/**
 * The picture that social networks show under a link to an indicator, 1200 × 630, as HTML. `pictures.mjs` turns it into a PNG
 * at every build, so it follows the data. It always carries its period, because an old post keeps its old picture.
 */
import { headline } from "../components/Figures";
import { chartSeries, spikeLimit, type ChartInput } from "./chart-data";
import { info, sourceName, type Point } from "./data";
import { drawn, figure, normalize, when } from "./format";
import { chartView, slug, type Indicator, type ViewSpec } from "./indicators";
import { pageOf } from "./pages";

const YEARS = 10, W = 500, H = 270;
const esc = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");

/** What the number counts, from the texts of the site: "7,7%" and "του εργατικού δυναμικού". */
export function counts(ind: Indicator): string {
  const s = ind.views[0];
  if (s.growth) return [ind.counts && !normalize(ind.name).includes(normalize(ind.counts)) && ind.counts, "σε σχέση με πέρυσι"].filter(Boolean).join(", ");
  return s.unit === "index" || s.unit === "points" ? s.note : s.note.split(",")[0].replace(/^(% |ευρώ )/, "");
}

/** Greece over ten years, in the same measure as the number. When spikes would hide the rest, the level that the site draws, with its name. Missing values leave a gap. */
function line(ind: Indicator): string {
  const { geo, spec: now } = headline(ind), of = (spec: ViewSpec): ChartInput => ({ ind, spec, geos: [geo], years: YEARS });
  const spec = spikeLimit(of(now)) ? chartView(ind) : now, input = of(spec);
  if (spikeLimit(input)) return "";
  const pts = chartSeries(input)[0]?.pts ?? [], known = pts.filter((p): p is Point & { v: number } => p.v != null);
  if (known.length < 2) return "";
  const v = known.map((p) => p.v);
  const also = [...(ind.axis === "zero" ? [0] : []), ...(ind.base ? [ind.refLine!.at] : [])];
  const lo = Math.min(...v, ...also), hi = Math.max(...v, ...also), first = known[0].t, end = known.at(-1)!;
  const x = (t: number) => ((t - first) / (end.t - first)) * W, y = (n: number) => H - ((n - lo) / (hi - lo || 1)) * H;
  let d = "", pen = false, before: number | null = null;
  for (const p of pts) {
    if (p.v == null) { pen = false; continue; }
    const at = `${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`;
    d += pen ? (ind.step && before != null ? `L${x(p.t).toFixed(1)} ${before.toFixed(1)}` : "") + `L${at}` : `M${at}`;
    pen = true; before = y(p.v);
  }
  const rule = (n: number, text: string, dash = "") => `<line x1="0" x2="${W}" y1="${y(n)}" y2="${y(n)}" stroke="#7f98a5" stroke-width="1.5" ${dash}/><text x="-12" y="${y(n) + 7}" text-anchor="end">${text}</text>`;
  const year = (t: number) => new Date(t).getUTCFullYear();
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${spec === now ? "" : `<text x="0" y="-22">${esc(spec.label)}</text>`}
    ${ind.axis === "zero" ? rule(0, "0") : ""}${ind.base ? `<line x1="0" x2="${W}" y1="${y(ind.refLine!.at)}" y2="${y(ind.refLine!.at)}" stroke="#435865" stroke-width="2" stroke-dasharray="7 6"/><text x="${W}" y="${y(ind.refLine!.at) - 12}" text-anchor="end">${esc(ind.refLine!.label)}</text>` : ""}
    <path d="${d}" fill="none" stroke="#00648f" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${W}" cy="${y(end.v)}" r="10" fill="#0095d0"/>
    <text x="0" y="${H + 40}">${year(first)}</text><text x="${W}" y="${H + 40}" text-anchor="end">${year(end.t)}</text></svg>`;
}

export function shareCard(ind: Indicator): { view: string; alt: string; html: string } | null {
  const { last, spec } = headline(ind), f = info(ind.id);
  if (!last || last.v == null || !f) return null;
  const { heading } = pageOf(slug(ind.id)), n = figure(last.v, spec), at = drawn(when(last.p, spec));
  const [, digits, unit] = n.match(/^([+−]?[\d.,]+)(.*)$/)!;
  return { view: slug(ind.id), alt: `${heading}: ${n} ${counts(ind)}, ${at}. MoneyMinority Data Lab`,
    html: `<i class="mark"></i><h1${heading.length > 31 ? ' class="long"' : ""}>${esc(heading)}</h1><p class="n">${digits}<small${unit.trim() === unit ? "" : ' class="apart"'}>${unit.trim()}</small></p><p class="what">${esc(counts(ind))}<br><b>${esc(at)}</b></p>${line(ind)}<p class="from">Πηγή: ${esc(sourceName(f))}</p>` };
}

/** The frame around every picture. Fonts and logo come as data addresses from `pictures.mjs`. */
export const shareStyle = `
  * { margin: 0; box-sizing: border-box; } body { position: relative; width: 1200px; height: 630px; overflow: hidden; background: #dcebf3; color: #10232f; font-family: Inter; }
  .mark { position: absolute; left: 72px; top: 58px; width: 110px; height: 4px; background: #0095d0; } .mark::after { content: ""; position: absolute; right: -9px; top: -7px; width: 18px; height: 18px; border-radius: 50%; background: #0095d0; }
  .logo { position: absolute; right: 60px; top: 42px; width: 136px; }
  h1 { position: absolute; left: 72px; top: 92px; width: 900px; font: 600 60px/1.12 "Source Serif 4"; letter-spacing: -.02em; text-wrap: balance; } h1.long { font-size: 46px; }
  .n { position: absolute; left: 66px; top: 226px; font: 600 164px/1 "Source Serif 4"; letter-spacing: -.04em; color: #00648f; white-space: nowrap; } .n small { font-size: .5em; letter-spacing: -.02em; margin-left: .06em; } .n .apart { margin-left: .22em; }
  .what { position: absolute; left: 72px; top: 412px; width: 500px; font-size: 28px; line-height: 1.4; color: #435865; text-wrap: balance; } .what b { font-weight: 600; color: #10232f; }
  svg { position: absolute; left: 628px; top: 236px; overflow: visible; font: 500 22px Inter; } svg text { fill: #435865; }
  .from { position: absolute; left: 72px; bottom: 36px; font-size: 20px; color: #435865; }`;
