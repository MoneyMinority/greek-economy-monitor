/** Draws a chart and redraws it when its box changes. The drawing library loads separately from the text. */
import { useEffect, useRef, useState } from "react";
import type { ChartInput } from "../lib/chart-data";

export const LoadFailed = ({ retry, height }: { retry: () => void; height?: number }) => (
  <div className="state" style={{ minHeight: height }} role="alert"><strong>Το διάγραμμα δεν φορτώθηκε.</strong> <button type="button" className="link" onClick={retry}>Δοκίμασε ξανά</button></div>
);

/** Browsers can remember a script that failed. If the reader's retry fails too, a new page is the way out; it opens at the same place. */
const library = (again: boolean) => import("../lib/chart").catch((e) => { if (again && navigator.onLine) location.reload(); throw e; });

export function ChartCanvas({ input, label, className, height, lazy = false }: { input: ChartInput; label: string; className: string; height?: number; /** Draw only when it comes close to the screen. */ lazy?: boolean }) {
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
    void library(again.current).then(({ draw, echarts, readTheme }) => {
      if (!live) return;
      const chart = echarts.init(el);
      const paint = () => { if (live && el.clientWidth) { chart.resize(); draw(chart, input, readTheme(el), el.clientWidth); } };
      paint();
      void document.fonts.ready.then(paint);
      const ro = new ResizeObserver(paint);
      ro.observe(el);
      stop = () => { ro.disconnect(); chart.dispose(); };
    }, () => live && setFailed(true));
    return () => { live = false; stop(); };
  }, [input, failed, near]);
  if (failed) return <LoadFailed retry={() => { again.current = true; setFailed(false); }} height={height} />;
  return <div ref={box} className={className} style={{ height }} role="img" aria-label={label} />;
}
