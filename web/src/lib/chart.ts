/** One ECharts option builder for the site, the lead story and the image export. */
import { LineChart } from "echarts/charts";
import { GraphicComponent, GridComponent, MarkAreaComponent, MarkLineComponent, TooltipComponent } from "echarts/components";
import * as echarts from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { chartSeries, spikeLimit, type ChartInput } from "./chart-data";
import { END, type Geo } from "./data";
import { drawn, endMonth, num, period, value, when, signed } from "./format";
import { chosen, colourKey, geoName } from "./countries";

echarts.use([LineChart, GridComponent, MarkAreaComponent, MarkLineComponent, GraphicComponent, TooltipComponent, CanvasRenderer]);
export { echarts };

export interface Theme { ink: string; muted: string; grid: string; axis: string; shade: string; surface: string; font: string; geo: Record<Geo, string>; inside: boolean }
export function readTheme(el: Element): Theme {
  const c = getComputedStyle(el);
  const v = (n: string) => c.getPropertyValue(n).trim();
  return { ink: v("--ink"), muted: v("--ink-2"), grid: v("--grid"), axis: v("--axis"), shade: v("--shade"), surface: v("--surface"), font: v("--font-chart").replace(/"/g, "'"), inside: v("--chart-labels") === "inside",
    geo: Object.fromEntries([["EL", v("--geo-el")], ["EA", v("--geo-ea")], ["other", v("--other")], ["second", v("--geo-c1")], ...chosen().map((c) => [c, v(`--geo-${colourKey(c).toLowerCase()}`)])]) };
}

/** A small chart has no room for its explanation, so that opens above it and stays inside its width. */
const above = (at: number[], _p: unknown, _d: unknown, _r: unknown, size: { contentSize: number[]; viewSize: number[] }) =>
  [Math.max(0, Math.min(size.viewSize[0] - size.contentSize[0], at[0] - size.contentSize[0] / 2)), 6 - size.contentSize[1]];

/** Space for the names at the ends of the lines. */
const endRoom = (input: ChartInput) => Math.max(138, ...(input.lines?.map((l) => l.name) ?? input.geos.map(geoName)).map((n) => n.length * 8.6 + 62));

export function buildOption(input: ChartInput, th: Theme, width: number, scale = 1, refAtEnd = false): echarts.EChartsCoreOption {
  const { ind, spec } = input;
  const stepEnd = Math.min(END, input.window?.to ?? END);
  const data = chartSeries(input);
  const mini = Boolean(input.mini), narrow = mini || width / scale < 560;
  const fs = (narrow ? 12 : 13) * scale;
  const spike = spikeLimit(input);
  const labelRoom = (narrow ? 14 : endRoom(input)) * scale;
  const unit = (v: number, d = spec.decimals) => value(v, spec.unit, d);
  const names = new Map(data.flatMap((s) => s.pts.map((p) => [p.t, p.p] as const)));
  const isRate = spec.view.endsWith("_pct") || spec.view === "yoy_pct_avg3";
  const base = isRate || ind.axis === "zero" && spec.view !== "index_100" ? 0 : null;
  const ref = ind.refLine && spec === ind.views[0] ? ind.refLine : spec.view === "index_100" ? { at: 100, label: "" } : null;
  const span = data.length ? Math.max(...data.map((s) => s.pts.at(-1)!.t)) - Math.min(...data.map((s) => s.pts[0].t)) : 0;
  const t0 = data.length ? Math.min(...data.map((s) => s.pts[0].t)) : 0;
  // Scale labels sit on the grid lines, so the data starts a little to the right of them.
  const lead = th.inside ? span * ((narrow ? 46 : 54) * scale) / width : 0;
  const multiYear = span > 2.2 * 365 * 864e5;
  // Round years only: 2000, 2005, 2010.
  const every = [1, 2, 5, 10].find((n) => span / (365.25 * 864e5) / n <= (narrow ? 5 : 10)) ?? 10;
  const y0 = Math.ceil(new Date(t0).getUTCFullYear() / every) * every;
  const values: number[] = [];
  for (let y = y0; multiYear && Date.UTC(y, 0, 1) <= t0 + span; y += every) if (Date.UTC(y, 0, 1) >= t0) values.push(Date.UTC(y, 0, 1));
  const years = mini ? { customValues: [t0, t0 + span] } : multiYear ? { customValues: values } : {};

  return {
    animation: false,
    textStyle: { fontFamily: th.font },
    grid: { left: th.inside ? 0 : 4 * scale, right: labelRoom, top: 14 * scale, bottom: 6 * scale, containLabel: !th.inside, ...(th.inside ? { top: (mini ? 20 : 26) * scale, bottom: (mini ? 26 : 30) * scale } : {}) },
    xAxis: {
      type: "time", min: lead ? t0 - lead : undefined, max: ind.step ? stepEnd : undefined,
      axisLine: { onZero: false, lineStyle: { color: th.axis, width: scale } }, axisTick: { show: true, length: 5 * scale, ...years, lineStyle: { color: th.axis } }, splitLine: { show: false },
      splitNumber: narrow ? 4 : 8,
      axisLabel: { color: th.muted, fontSize: fs, margin: 10 * scale, ...years, hideOverlap: true, ...(mini ? { alignMinLabel: "left" as const, alignMaxLabel: "right" as const } : {}),
        formatter: (t: number) => { if (mini) return endMonth(names.get(t) ?? "");
          if (t < t0 - 40 * 864e5) return ""; const d = new Date(t); return multiYear ? String(d.getUTCFullYear()) : period(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`); } },
    },
    yAxis: {
      type: "value", scale: base === null,
      // An indicator measured against an area always shows how far that area is, with room for the name of the line.
      ...(ind.base && ref ? { max: (v: { max: number }) => (v.max < ref.at + 5 ? ref.at + 10 : null) } : { max: spike?.limit }), ...(mini && ref?.at === 100 ? { interval: 40, min: (v: { min: number }) => 100 - 40 * Math.ceil((100 - v.min) / 40), max: (v: { max: number }) => 100 + 40 * Math.ceil((v.max - 100) / 40) } : {}), splitNumber: mini ? 2 : narrow ? 4 : 5,
      axisLine: { show: false }, axisTick: { show: false },
      splitLine: { lineStyle: { color: th.grid, width: scale } },
      axisLabel: { color: th.muted, fontSize: fs, ...(th.inside ? { inside: true, margin: 0, verticalAlign: "bottom" as const, padding: [0, 0, 4 * scale, 0] } : {}), formatter: (v: number) => (spec.unit === "percent" ? `${num(v, Number.isInteger(v) ? 0 : 1)}%` : spec.unit === "pp" ? `${num(v, Number.isInteger(v) ? 0 : 1)}\u00a0π.μ.` : spec.unit === "nights" ? num(v / 1e6, 0) : num(v, Number.isInteger(v) ? 0 : 1)) },
    },
    tooltip: {
      trigger: "axis", confine: !mini, ...(mini ? { position: above } : {}), backgroundColor: th.surface, borderColor: th.axis, borderWidth: 1, padding: [8, 12],
      extraCssText: "box-shadow:none;border-radius:2px;", textStyle: { color: th.ink, fontSize: 13, fontFamily: th.font },
      axisPointer: { type: "line", snap: true, lineStyle: { color: th.muted, width: 1, type: "solid" } },
      formatter: (raw: unknown) => {
        const box = document.createElement("div");
        const rows = raw as { seriesName: string; color: string; value: [number, number | null] }[];
        const head = document.createElement("div");
        head.style.cssText = `font-size:12px;color:${th.muted};margin-bottom:4px`;
        const p = names.get(rows[0]?.value[0]);
        head.textContent = p ? (ind.step ? `Από ${period(p)}` : when(p, spec)) : "";
        box.append(head);
        for (const r of rows) {
          const row = document.createElement("div");
          row.style.cssText = "display:flex;align-items:center;gap:8px;line-height:1.5";
          const key = document.createElement("span"); key.style.cssText = `width:14px;height:3px;background:${r.color}`;
          const val = document.createElement("strong"); val.style.cssText = "font-variant-numeric:tabular-nums;min-width:52px";
          val.textContent = r.value[1] == null ? "δεν υπάρχει τιμή" : unit(r.value[1]);
          const nm = document.createElement("span"); nm.style.color = th.muted; nm.textContent = r.seriesName;
          row.append(key, val, nm); box.append(row);
        }
        const [a, b] = rows.map((r) => r.value[1]);
        if (input.since && a != null && b != null) {
          const small = (text: string) => { const d = document.createElement("div"); d.style.cssText = `font-size:12px;color:${th.muted}`; d.textContent = text; box.append(d); return d; };
          const move = (name: string, v: number) => `${name} ${signed(v - 100, 1)}%`;
          small(`Από το ${input.since}: ${move(rows[1].seriesName, b)}, ${move(rows[0].seriesName.toLocaleLowerCase("el"), a)}`).style.marginTop = "4px";
          small(`Διαφορά ${signed(b - a, 1)} π.μ.`);
        }
        return box;
      },
    },
    series: data.map((s, i) => {
      const last = s.pts.filter((p) => p.v != null).at(-1)!;
      const pts: (number | null)[][] = s.pts.map((p) => [p.t, p.v]);
      if (ind.step) pts.push([stepEnd, last.v]);
      const end = ind.step ? stepEnd : last.t;
      if (ind.step) names.set(stepEnd, last.p);
      return {
        name: s.name ?? geoName(s.geo), type: "line", data: pts, step: ind.step ? "end" : false, connectNulls: false, z: s.geo === "EL" ? 5 : 3,
        color: th.geo[s.geo], lineStyle: { width: (mini ? 2.25 : s.geo === "EL" ? (th.inside ? 3.5 : 2.5) : th.inside ? 2.75 : 2) * scale, cap: "round", join: "round" },
        symbol: "circle", showSymbol: true, itemStyle: { color: th.geo[s.geo], borderColor: th.surface, borderWidth: 1.5 * scale },
        symbolSize: (v: number[]) => (v[0] === end ? 9 * scale : 0), emphasis: { scale: false },
        endLabel: narrow ? undefined : { show: true, distance: 10 * scale, fontSize: fs, color: th.ink, lineHeight: 17 * scale,
          formatter: `{n|${s.name ?? geoName(s.geo)}} {v|${unit(last.v!)}}`,
          rich: { n: { color: th.ink, fontSize: fs, fontWeight: 600, lineHeight: 17 * scale }, v: { color: th.muted, fontSize: fs, lineHeight: 17 * scale } } },
        markArea: i > 0 || !input.shades?.length ? undefined : { silent: true, z: 0, animation: false, itemStyle: { color: th.shade }, label: { show: false },
          data: input.shades.filter((a) => a.to > t0 && a.from < t0 + span).map((a) => [{ name: a.name, xAxis: Math.max(a.from, t0) }, { xAxis: Math.min(a.to, t0 + span) }]) },
        markLine: i > 0 ? undefined : { silent: true, symbol: "none", animation: false, data: [
          ...(base === 0 ? [{ yAxis: 0, lineStyle: { color: th.muted, width: 1.25 * scale, type: "solid" as const }, label: { show: false } }] : []),
          ...(ref ? [{ yAxis: ref.at, lineStyle: { color: th.muted, width: 1.25 * scale, type: [6 * scale, 4 * scale] },
            label: { show: Boolean(ref.label) && !(th.inside && narrow && scale === 1), position: refAtEnd ? "end" as const : "insideStartTop" as const, distance: refAtEnd ? 10 * scale : th.inside ? [34 * scale, 3 * scale] : 3 * scale, backgroundColor: th.surface, padding: [1, 3], formatter: ref.label, color: th.muted, fontSize: 12 * scale } }] : []),
        ] },
      };
    }),
  };
}

/** Draws the option, then moves the end labels apart where two lines finish close together. */
export function draw(chart: echarts.ECharts, input: ChartInput, th: Theme, width: number, scale = 1) {
  chart.setOption(buildOption(input, th, width, scale), true);
  const y = (v: number) => chart.convertToPixel({ yAxisIndex: 0 }, v);
  const ref = input.spec === input.ind.views[0] ? input.ind.refLine : undefined;
  if (ref && th.inside && width / scale >= 560 && chartSeries(input).every((s) => Math.abs(y(s.pts.filter((p) => p.v != null).at(-1)!.v!) - y(ref.at)) > 15 * scale)) chart.setOption(buildOption(input, th, width, scale, true), true);
  const ends = chartSeries(input).map((s, i) => ({ i, y: chart.convertToPixel({ yAxisIndex: 0 }, s.pts.filter((p) => p.v != null).at(-1)!.v!) })).sort((a, b) => a.y - b.y);
  const gap = 18 * scale;
  const at = ends.map((e) => e.y);
  for (let pass = 0; pass < 60; pass++) for (let i = 1; i < at.length; i++) {
    const short = gap - (at[i] - at[i - 1]);
    if (short > 0.1) { at[i - 1] -= short / 2; at[i] += short / 2; }
  }
  if (ends.some((e, i) => Math.abs(e.y - at[i]) > 0.1)) chart.setOption({ series: ends.map((_, i) => ({ endLabel: { offset: [0, at[ends.findIndex((e) => e.i === i)] - ends.find((e) => e.i === i)!.y] } })) });
  chart.setOption({ graphic: { elements: input.notes ? noteShapes(chart, input, th, width, scale) : [] } }, { replaceMerge: ["graphic"] });
}

type Box = [x0: number, y0: number, x1: number, y1: number];
const overlap = (a: Box, b: Box) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

/**
 * Two-line notes with a curved arrow to the exact observation. Phones show the last note only, and name the
 * reference line in the legend. A note takes the first free spot around its point and is left out if there is none.
 */
function noteShapes(chart: echarts.ECharts, input: ChartInput, th: Theme, width: number, k: number) {
  const data = chartSeries(input), el = data.find((s) => s.geo === "EL");
  const list = input.spec === input.ind.views[0] ? (input.ind.notes ?? []) : [];
  if (!el || !list.length) return [];
  const narrow = width / k < 560;
  const px = (t: number, v: number) => chart.convertToPixel({ xAxisIndex: 0, yAxisIndex: 0 }, [t, v]) as [number, number];
  // Both axes are linear, so two points give the position of all others.
  const [ax0, ay0] = px(0, 0), [ax1, ay1] = px(1e12, 100);
  const at = (t: number, v: number): [number, number] => [ax0 + (t / 1e12) * (ax1 - ax0), ay0 + (v / 100) * (ay1 - ay0)];
  const lines = data.map((s) => s.pts.map((p) => (p.v == null ? null : at(p.t, p.v))));
  const crossesLine = (b: Box) => lines.some((l) => l.some((p, i) => {
    const q = l[i - 1];
    if (!p || !q || Math.max(p[0], q[0]) < b[0] || Math.min(p[0], q[0]) > b[2]) return false;
    for (let f = 0; f <= 1; f += 0.05) if (overlap(b, [q[0] + (p[0] - q[0]) * f, q[1] + (p[1] - q[1]) * f, q[0] + (p[0] - q[0]) * f + 1, q[1] + (p[1] - q[1]) * f + 1])) return true;
    return false;
  }));
  const taken: Box[] = [];
  // The scale labels sit on the left, the names of the lines on the right.
  const left = 44 * k, right = width - (narrow ? 0 : endRoom(input) * k), bottom = chart.getHeight() - 32 * k;
  return (narrow ? list.slice(-1) : list).flatMap((n) => {
    const w = el.pts.filter((p) => p.v != null && p.p >= n.from && p.p <= n.to);
    if (!w.length || w[0].p > n.from && el.pts[0].p > n.from) return [];
    const x = w.reduce((a, b) => ((n.pick === "max" ? b.v! > a.v! : b.v! < a.v!) ? b : a));
    const [cx, cy] = at(x.t, x.v!);
    const second = `${value(x.v, input.spec.unit, input.spec.decimals)}, ${drawn(period(x.p))}`;
    const wide = Math.max(n.text.length * 8.4, second.length * 7.4) * k;
    const side = n.side === "left" ? -1 : 1, base = narrow ? 30 : 46;
    const spots = [base, base * 1.8, base * 3].flatMap((r) => [side, -side].flatMap((dir) => [n.dy, 0, 26, -26, 60, -60].map((dy) => ({ dir, tx: cx + dir * r * k, ty: cy + dy * k }))));
    const spot = spots.map((s) => ({ ...s, box: [s.dir < 0 ? s.tx - wide : s.tx - 3 * k, s.ty - 20 * k, s.dir < 0 ? s.tx + 3 * k : s.tx + wide, s.ty + 20 * k] as Box }))
      .find(({ box: b }) => b[0] >= left && b[1] >= 0 && b[2] <= right && b[3] <= bottom && !taken.some((t) => overlap(b, t)) && !crossesLine(b));
    if (!spot) return [];
    const { dir, tx, ty } = spot;
    taken.push(spot.box);
    const ax = cx + dir * 9 * k, sx = tx - dir * 6 * k, h = 5 * k;
    return [
      { type: "circle", silent: true, z: 20, shape: { cx, cy, r: 5 * k }, style: { fill: th.surface, stroke: th.geo.EL, lineWidth: 2.5 * k } },
      { type: "bezierCurve", silent: true, z: 20, shape: { x1: sx, y1: ty, x2: ax, y2: cy, cpx1: (sx + ax) / 2, cpy1: ty, cpx2: (sx + ax) / 2, cpy2: cy }, style: { stroke: th.ink, lineWidth: 1.25 * k, fill: "none" } },
      { type: "polyline", silent: true, z: 20, shape: { points: [[ax + dir * h, cy - h * 0.8], [ax, cy], [ax + dir * h, cy + h * 0.8]] }, style: { stroke: th.ink, lineWidth: 1.25 * k, fill: "none" } },
      { type: "text", silent: true, z: 20, x: tx, y: ty, style: { text: `{a|${n.text}}\n{b|${second}}`, align: dir < 0 ? "right" : "left", verticalAlign: "middle", backgroundColor: th.surface, padding: [1 * k, 3 * k],
        rich: { a: { fill: th.ink, font: `600 ${14 * k}px ${th.font}`, lineHeight: 19 * k }, b: { fill: th.muted, font: `400 ${13 * k}px ${th.font}`, lineHeight: 18 * k } } } },
    ];
  });
}
