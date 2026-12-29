/** Draws a chart and redraws it when its box changes. The drawing library loads separately from the text. */
import { useEffect, useRef, useState } from "react";
import type { ChartInput } from "../lib/chart-data";

export const LoadFailed = ({ retry, height }: { retry: () => void; height?: number }) => (
  <div className="state" style={{ minHeight: height }} role="alert"><strong>Το διάγραμμα δεν φορτώθηκε.</strong> <button type="button" className="link" onClick={retry}>Δοκίμασε ξανά</button></div>
);

/** Browsers can remember a script that failed. If the reader's retry fails too, a new page is the way out; it opens at the same place. */
const library = (again: boolean) => import("../lib/chart").catch((e) => { if (again && navigator.onLine) location.reload(); throw e; });

export function ChartCanvas({ input, label, className, height }: { input: ChartInput; label: string; className: string; height?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false), again = useRef(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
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
  }, [input, failed]);
  if (failed) return <LoadFailed retry={() => { again.current = true; setFailed(false); }} height={height} />;
  return <div ref={box} className={className} style={{ height }} role="img" aria-label={label} />;
}
