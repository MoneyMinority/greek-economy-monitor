/** Draws a chart and redraws it when its box changes. The drawing library loads separately from the text. */
import { useEffect, useRef, useState } from "react";
import type { ChartInput } from "../lib/chart-data";
import { reveal, type Reveal } from "../lib/reveal";

export const LoadFailed = ({ retry, height }: { retry: () => void; height?: number }) => (
  <div className="state" style={{ minHeight: height }} role="alert"><strong>Το διάγραμμα δεν φορτώθηκε.</strong> <button type="button" className="link" onClick={retry}>Δοκίμασε ξανά</button></div>
);

/** Browsers can remember a script that failed. If the reader's retry fails too, a new page is the way out; it opens at the same place. */
const library = (again: boolean) => import("../lib/chart").catch((e) => { if (again && navigator.onLine) location.reload(); throw e; });

/** Charts already drawn line by line in this visit. Each does it once, so going back or forth never makes the reader wait. */
const shown = new Set<string>();
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function ChartCanvas({ input, label, className, height, lazy = false, reveal: ms = 0 }: { /** Milliseconds in which the lines are drawn from left to right, the first time the chart is on screen. */ reveal?: number; input: ChartInput; label: string; className: string; height?: number; /** Draw only when it comes close to the screen. */ lazy?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(!lazy);
  const [failed, setFailed] = useState(false), again = useRef(false);
  useEffect(() => {
    if (near) return;
    const watch = new IntersectionObserver((all) => { if (all.some((e) => e.isIntersecting)) setNear(true); }, { rootMargin: "400px" });
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, [near]);
  useEffect(() => {
    const el = box.current;
    if (!el || !near) return;
    let live = true, stop = () => {};
    void library(again.current).then(async ({ draw, echarts, readTheme }) => {
      if (!live) return;
      const chart = echarts.init(el);
      let size = "", run: Reveal | null = null;
      const paint = () => { if (live && el.clientWidth) { size = `${el.clientWidth}x${el.clientHeight}`; run?.stop(); run = null; chart.resize(); draw(chart, input, readTheme(el), el.clientWidth); } };
      const ro = new ResizeObserver(() => { if (size !== `${el.clientWidth}x${el.clientHeight}`) paint(); });
      let seen: IntersectionObserver | null = null;
      stop = () => { ro.disconnect(); seen?.disconnect(); run?.stop(); chart.dispose(); };
      const first = ms > 0 && !shown.has(label) && !still();
      if (first) {
        // The fonts first, for at most a second: a repaint would end the drawing.
        await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1000))]);
        if (!live) return;
      }
      paint();
      if (first && el.clientWidth) {
        chart.getZr().flush();
        run = reveal(chart, echarts, ms);
        seen = new IntersectionObserver((all) => { if (all.some((e) => e.isIntersecting)) { seen?.disconnect(); shown.add(label); run?.play(() => { run = null; }); } }, { threshold: 0.35 });
        seen.observe(el);
      } else void document.fonts.ready.then(paint);
      ro.observe(el);
    }, () => live && setFailed(true));
    return () => { live = false; stop(); };
  }, [input, failed, near]);
  if (failed) return <LoadFailed retry={() => { again.current = true; setFailed(false); }} height={height} />;
  return <div ref={box} className={className} style={{ height }} role="img" aria-label={label} />;
}
