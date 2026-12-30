/**
 * Draws the lines of a finished chart from left to right, once. The scale and grid are there from the start, notes and
 * end labels appear when the line reaches them. It only hides and uncovers shapes, so what remains is the normal chart.
 */
import type { echarts } from "./chart";

interface Box { x: number; y: number; width: number; height: number }
interface Shape { type: string; z: number; ignore: boolean; parent?: Shape; invisible: boolean; getClipPath(): unknown; setClipPath(p: unknown): void; removeClipPath(): void; attr(k: string, v: unknown): void; getBoundingRect(): Box & { clone(): Box & { applyTransform(m: unknown): void } }; getComputedTransform(): unknown }

export interface Reveal { play(done: () => void): void; stop(): void }
/** z of the lines (3 and 5) and of the notes (20) in chart.ts. */
const DRAWN = [3, 5, 20];

export function reveal(chart: echarts.ECharts, core: typeof echarts, ms: number): Reveal {
  const width = chart.getWidth(), height = chart.getHeight();
  const all = (chart.getZr().storage.getDisplayList(true) as unknown as Shape[]).filter((s) => DRAWN.includes(s.z) && !s.invisible && s.type !== "ec-line" && s.type !== "line");
  const lines = all.filter((s) => s.type === "ec-polyline");
  // The library redraws the words of a text by itself, so the whole text is hidden, not its words.
  const rest = [...new Set(all.filter((s) => s.type !== "ec-polyline").map((s) => (s.parent?.type === "text" ? s.parent : s)))];
  const clip = new core.graphic.Rect({ shape: { x: 0, y: -50, width: 0, height: height + 100 } });
  const place = (s: Shape) => { const b = s.getBoundingRect().clone(), m = s.getComputedTransform(); if (m) b.applyTransform(m); return b; };
  const from = Math.min(...lines.map((l) => place(l).x)), to = Math.max(...lines.map((l) => { const b = place(l); return b.x + b.width; }));
  // A note appears together with the point it belongs to: the nearest one.
  const points = rest.filter((s) => s.type === "circle" && s.z === 20).map((s) => { const b = place(s); return b.x + b.width / 2; });
  const at = rest.map((s) => { const b = place(s); return Math.min(to, s.z !== 20 || !points.length ? to : points.reduce((p, q) => (Math.min(Math.abs(q - b.x), Math.abs(q - b.x - b.width)) < Math.min(Math.abs(p - b.x), Math.abs(p - b.x - b.width)) ? q : p))); });
  const hide = (s: Shape, on: boolean) => s.attr("ignore", on);
  for (const l of lines) l.setClipPath(clip);
  for (const s of rest) hide(s, true);
  let frame = 0, over = false;
  const stop = () => {
    if (over) return;
    over = true; cancelAnimationFrame(frame);
    for (const l of lines) l.removeClipPath();
    for (const s of rest) hide(s, false);
  };
  return { stop, play(done) {
    let start = 0;
    const step = (now: number) => {
      if (over) return;
      start ||= now;
      const t = Math.min(1, (now - start) / ms), x = from + (to - from) * (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2);
      clip.setShape({ width: t === 1 ? width : x + 1 });
      rest.forEach((s, i) => { if (at[i] <= x) hide(s, false); });
      if (t < 1) frame = requestAnimationFrame(step); else { stop(); done(); }
    };
    frame = requestAnimationFrame(step);
  } };
}
