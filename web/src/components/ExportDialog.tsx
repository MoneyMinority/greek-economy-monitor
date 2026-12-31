/** Image export: a standalone chart with its own layout, as PNG or SVG. */
import { useEffect, useRef, useState } from "react";
import logo from "../assets/moneyminority-logo.webp?inline";
import { chartSeries, type ChartInput } from "../lib/chart-data";
import { canvasPen, svgPen, type Pen } from "../lib/export-pen";
import { draw, echarts, readTheme } from "../lib/chart";
import { info, ours, sourceName } from "../lib/data";
import { drawn, when } from "../lib/format";
import { geoName } from "../lib/countries";
import { subtitleOf, titleOf } from "../lib/indicators";
import { saveBlob } from "../lib/save";
import { track } from "../lib/visits";

const SIZES = [
  { id: "newsletter", label: "Newsletter", w: 1600, h: 900, k: 1.75 },
  { id: "youtube", label: "YouTube", w: 1920, h: 1080, k: 2.1 },
  { id: "instagram", label: "Instagram", w: 1080, h: 1350, k: 1.75 },
];
type Size = (typeof SIZES)[number];
interface Texts { title: string; subtitle: string; notes: boolean }

/** The same drawing steps produce the PNG and the SVG, so the two always match. */
async function compose(make: typeof canvasPen | typeof svgPen, input: ChartInput, texts: Texts, size: Size, el: Element): Promise<Blob> {
  const th = readTheme(el);
  const css = getComputedStyle(el);
  const v = (n: string) => css.getPropertyValue(n).trim();
  const { w, h, k } = size;
  const pad = Math.round(w * 0.045);
  const serif = v("--font-serif");
  await Promise.all([document.fonts.load(`600 40px ${serif}`, "Αa"), document.fonts.load(`400 20px ${th.font}`, "Αa"), document.fonts.load(`600 20px ${th.font}`, "Αa")]);
  const pen: Pen = make(w, h);
  const wrap = (text: string, font: string, max: number) => {
    const out: string[] = []; let line = "";
    for (const word of text.split(/\s+/)) { const t = line ? `${line} ${word}` : word; if (pen.measure(t, font) > max && line) { out.push(line); line = word; } else line = t; }
    return [...out, line].filter(Boolean);
  };
  pen.rect(0, 0, w, h, v("--page"));
  // The line and dot of the logo marks every exported chart.
  pen.rect(pad, pad * 0.62, 58 * k, 2.5 * k, v("--dot"));
  pen.circle(pad + 58 * k, pad * 0.62 + 1.25 * k, 5 * k, v("--dot"));
  let y = pad * 0.62 + 40 * k;
  const titleFont = `600 ${28 * k}px ${serif}`, subFont = `400 ${15 * k}px ${th.font}`, keyFont = `600 ${14 * k}px ${th.font}`, footFont = `400 ${12.5 * k}px ${th.font}`;
  for (const l of wrap(texts.title, titleFont, w - 2 * pad)) { pen.text(l, pad, y, titleFont, th.ink); y += 35 * k; }
  y -= 8 * k;
  for (const l of wrap(texts.subtitle, subFont, w - 2 * pad)) { pen.text(l, pad, y, subFont, th.muted); y += 21 * k; }
  const foot = 62 * k;
  const cw = w - 2 * pad;
  const rows = chartSeries(input);
  // Narrow formats drop the end labels, so they get a legend instead.
  if (cw / k < 560) {
    let x = pad; y += 8 * k;
    for (const s of rows) {
      const width = 25 * k + pen.measure(geoName(s.geo), keyFont);
      if (x > pad && x + width > w - pad) { x = pad; y += 24 * k; }
      pen.rect(x, y - 6 * k, 18 * k, 3 * k, th.geo[s.geo]);
      pen.text(geoName(s.geo), x + 25 * k, y, keyFont, th.ink);
      x += width + 20 * k;
    }
    y += 6 * k;
  }
  pen.chart(echarts, (chart) => draw(chart, { ...input, notes: texts.notes }, th, cw, k), pad, y, cw, h - y - foot);
  const f = info(input.ind.id)!;
  const last = rows[0].pts.filter((p) => p.v != null).at(-1)!;
  const src = sourceName(f);
  pen.text(`Πηγή: ${src}${ours(f, input.spec.view) ? ", υπολογισμοί MoneyMinority" : ""}`, pad, h - pad * 0.62 - 17 * k, footFont, th.muted);
  pen.text(drawn(`Τελευταία παρατήρηση: ${when(last.p, input.spec)}`), pad, h - pad * 0.62, footFont, th.muted);
  const lh = 44 * k;
  await pen.image(logo, w - pad - lh * 2 + 10 * k, h - pad * 0.62 - lh + 6 * k, lh * 2, lh);
  return pen.finish();
}

export function ExportDialog({ input, onClose }: { input: ChartInput; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [size, setSize] = useState(SIZES[0]);
  const [title, setTitle] = useState(titleOf(input.ind, input.spec));
  const [subtitle, setSubtitle] = useState(subtitleOf(input.ind, input.spec));
  const hasNotes = Boolean(input.ind.notes?.length) && input.spec === input.ind.views[0] && input.geos.includes("EL");
  const [notes, setNotes] = useState(!input.window && (input.years === 0 || input.years === 20));
  const [src, setSrc] = useState("");
  const texts: Texts = { title: title || titleOf(input.ind, input.spec), subtitle, notes: notes && hasNotes };
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); }, []);
  useEffect(() => {
    let live = true, url = "";
    void compose(canvasPen, input, texts, size, ref.current!).then((b) => { if (live) setSrc(url = URL.createObjectURL(b)); });
    return () => { live = false; if (url) URL.revokeObjectURL(url); };
  }, [input, title, subtitle, notes, size]);
  const save = async (kind: "png" | "svg") => { track("chart_image", { indicator: input.ind.id, choice: `${size.id}-${kind}` }); return saveBlob(`${input.ind.id}-${size.id}.${kind}`, await compose(kind === "png" ? canvasPen : svgPen, input, texts, size, ref.current!)); };
  return (
    <dialog ref={ref} className="export" onClose={onClose} aria-label="Λήψη εικόνας">
      <div className="export-head">
        <div className="seg" role="group" aria-label="Μέγεθος">{SIZES.map((s) => <button key={s.id} type="button" aria-pressed={s === size} onClick={() => setSize(s)}>{s.label}</button>)}</div>
        <button type="button" className="link" onClick={() => ref.current!.close()}>Κλείσιμο</button>
      </div>
      <div className="export-fields">
        <label>Τίτλος<input value={title} maxLength={90} onChange={(e) => setTitle(e.target.value)} /></label>
        <label>Υπότιτλος<input value={subtitle} maxLength={140} placeholder="Προαιρετικός" onChange={(e) => setSubtitle(e.target.value)} /></label>
      </div>
      <div className="export-view">{src && <img src={src} alt={`Προεπισκόπηση: ${title}`} />}</div>
      <div className="export-foot">
        {hasNotes ? <label className="export-check"><input type="checkbox" checked={notes} onChange={(e) => setNotes(e.target.checked)} />Σημειώσεις στο διάγραμμα</label> : <span />}
        <span className="muted">{size.w} × {size.h}</span>
        <button type="button" onClick={() => void save("svg")}>Αποθήκευση SVG</button>
        <button type="button" className="primary" onClick={() => void save("png")}>Αποθήκευση PNG</button>
      </div>
    </dialog>
  );
}
