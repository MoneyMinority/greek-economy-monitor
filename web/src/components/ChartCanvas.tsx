/** Draws a chart and redraws it when its box changes. The drawing library loads separately from the text. */
import { useEffect, useRef, useState } from "react";
import type { ChartInput } from "../lib/chart-data";

/** After an update the old files are gone, so only a reload helps. The address keeps the indicator. */
export const LoadFailed = () => <div className="state" role="alert"><strong>Το διάγραμμα δεν φορτώθηκε.</strong> <button type="button" className="link" onClick={() => location.reload()}>Ανανέωση σελίδας</button></div>;

export function ChartCanvas({ input, label, className, height }: { input: ChartInput; label: string; className: string; height?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const el = box.current!;
    let live = true, stop = () => {};
    void import("../lib/chart").then(({ draw, echarts, readTheme }) => {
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
  }, [input]);
  if (failed) return <LoadFailed />;
  return <div ref={box} className={className} style={{ height }} role="img" aria-label={label} />;
}
