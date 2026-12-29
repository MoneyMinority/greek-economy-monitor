/** Two ways to draw the exported image, with the same calls: pixels (PNG) and vectors (SVG). */
import type { EChartsType } from "echarts/core";
import { SVGRenderer } from "echarts/renderers";

type Echarts = typeof import("echarts/core");
export interface Pen {
  measure(text: string, font: string): number;
  rect(x: number, y: number, w: number, h: number, fill: string): void;
  circle(x: number, y: number, r: number, fill: string): void;
  text(text: string, x: number, y: number, font: string, fill: string): void;
  chart(lib: Echarts, paint: (chart: EChartsType) => void, x: number, y: number, w: number, h: number): void;
  image(url: string, x: number, y: number, w: number, h: number): Promise<void>;
  finish(): Promise<Blob>;
}

export function canvasPen(w: number, h: number): Pen {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  return {
    measure: (t, font) => { g.font = font; return g.measureText(t).width; },
    rect: (x, y, rw, rh, fill) => { g.fillStyle = fill; g.fillRect(x, y, rw, rh); },
    circle: (x, y, r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); },
    text: (t, x, y, font, fill) => { g.font = font; g.fillStyle = fill; g.fillText(t, x, y); },
    chart: (lib, paint, x, y, cw, ch) => {
      const chart = lib.init(document.createElement("div"), undefined, { width: cw, height: ch, devicePixelRatio: 1, renderer: "canvas" });
      paint(chart);
      g.drawImage(chart.getRenderedCanvas({ pixelRatio: 1 }), x, y);
      chart.dispose();
    },
    image: async (url, x, y, iw, ih) => { const img = new Image(); img.src = url; await img.decode(); g.drawImage(img, x, y, iw, ih); },
    finish: () => new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("PNG failed"))), "image/png")),
  };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function svgPen(w: number, h: number): Pen {
  const out: string[] = [];
  const ruler = canvasPen(1, 1);
  return {
    measure: ruler.measure,
    rect: (x, y, rw, rh, fill) => { out.push(`<rect x="${x}" y="${y}" width="${rw}" height="${rh}" fill="${esc(fill)}"/>`); },
    circle: (x, y, r, fill) => { out.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${esc(fill)}"/>`); },
    text: (t, x, y, font, fill) => {
      const [, weight, size, family] = font.match(/^(\d+) ([\d.]+)px (.+)$/)!;
      out.push(`<text x="${x}" y="${y}" font-family="${esc(family)}" font-size="${size}" font-weight="${weight}" fill="${esc(fill)}">${esc(t)}</text>`);
    },
    chart: (lib, paint, x, y, cw, ch) => {
      lib.use(SVGRenderer);
      const chart = lib.init(null, undefined, { renderer: "svg", ssr: true, width: cw, height: ch });
      paint(chart);
      out.push(chart.renderToSVGString().replace("<svg ", `<svg x="${x}" y="${y}" `));
      chart.dispose();
    },
    image: async (url, x, y, iw, ih) => { out.push(`<image href="${await asPng(url)}" x="${x}" y="${y}" width="${iw}" height="${ih}"/>`); },
    finish: async () => new Blob([`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><style>${await fontFaces()}</style>${out.join("")}</svg>`], { type: "image/svg+xml" }),
  };
}

/** Design tools often cannot read WebP inside an SVG. */
async function asPng(url: string): Promise<string> {
  const img = new Image(); img.src = url; await img.decode();
  const c = document.createElement("canvas"); c.width = img.naturalWidth; c.height = img.naturalHeight;
  c.getContext("2d")!.drawImage(img, 0, 0);
  return c.toDataURL("image/png");
}

let faces: Promise<string> | undefined;
/** The page's Greek and Latin fonts travel inside the file, so it looks the same in every browser. */
function fontFaces(): Promise<string> {
  return (faces ??= (async () => {
    const rules = [...document.styleSheets].flatMap((s) => { try { return [...s.cssRules]; } catch { return []; } }).filter((r): r is CSSFontFaceRule => r instanceof CSSFontFaceRule);
    const key = (family: string, range: string) => `${family}|${range}`.replace(/["'\s]/g, "").toLowerCase();
    const loaded = new Set([...document.fonts].filter((f) => f.status === "loaded").map((f) => key(f.family, f.unicodeRange)));
    const wanted = rules.filter((r) => loaded.has(key(r.style.getPropertyValue("font-family"), r.style.getPropertyValue("unicode-range"))));
    return (await Promise.all(wanted.map(async (r) => {
      const url = r.style.getPropertyValue("src").match(/url\("?([^")]+)"?\)/)?.[1];
      if (!url) return "";
      const data = url.startsWith("data:") ? url : await toDataUrl(new URL(url, r.parentStyleSheet?.href ?? location.href).href);
      return data && `@font-face{font-family:${r.style.getPropertyValue("font-family")};font-weight:${r.style.getPropertyValue("font-weight") || 400};src:url(${data}) format("woff2");unicode-range:${r.style.getPropertyValue("unicode-range")}}`;
    }))).join("");
  })());
}
async function toDataUrl(url: string): Promise<string> {
  try {
    const blob = await (await fetch(url)).blob();
    return await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.readAsDataURL(blob); });
  } catch { return ""; }
}
