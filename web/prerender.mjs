/**
 * After `vite build`: writes every view as a real file, dist/index.html for the overview and
 * dist/<view>/index.html for the rest, so that search engines, shared links and readers without
 * JavaScript get its text, title and latest values. In the browser React replaces it.
 * Also writes sitemap.xml with all the addresses.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { createServer } from "vite";
import { pictures } from "./pictures.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
const base = process.env.BASE_PATH ?? "/greek-economy/", SITE = "https://moneyminority.com";
// An old link such as #wages lands on the overview file; it must not flash the overview before React starts.
const CLEAR = '<script>if(location.hash.length>1)document.getElementById("root").textContent=""</script>';
const esc = (s) => s.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

globalThis.location = { hash: "", href: "", pathname: base };
// The base is given here because the dev server that loads the components would otherwise use "/".
const server = await createServer({ root, base, mode: "production", appType: "custom", server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true } });
try {
  const { Page } = await server.ssrLoadModule("/src/components/Page.tsx");
  const { VIEWS, HIDDEN, href, setAddress } = await server.ssrLoadModule("/src/lib/navigation.ts");
  const { pageOf } = await server.ssrLoadModule("/src/lib/pages.ts");
  const { updatedAt } = await server.ssrLoadModule("/src/lib/data.ts");
  const { INDICATORS } = await server.ssrLoadModule("/src/lib/indicators.ts");
  const { shareCard, shareStyle } = await server.ssrLoadModule("/src/lib/share-card.ts");
  const shared = await pictures(root, INDICATORS.map(shareCard).filter(Boolean), shareStyle);
  const template = readFileSync(`${root}dist/index.html`, "utf8");
  const put = (html, pattern, value) => {
    if (html.match(new RegExp(pattern, "g"))?.length !== 1) throw new Error(`index.html: ${pattern} must be there once`);
    return html.replace(pattern, (_, before, after) => before + value + after);
  };
  const views = ["", ...VIEWS], urls = views.map((v) => SITE + href(v));
  views.forEach((view, i) => {
    setAddress(view);
    const body = renderToString(createElement(Page)), { title, heading, description } = pageOf(view);
    let html = put(template, /(<div id="root">)(<\/div>)/, body);
    if (view === "") html = html.replace("</noscript>", () => `</noscript>${CLEAR}`);
    html = put(html, /(<title>)[^<]*(<\/title>)/, esc(title));
    html = put(html, /(<meta name="description" content=")[^"]*(")/, esc(description));
    html = put(html, /(<link rel="canonical" href=")[^"]*(")/, urls[i]);
    html = put(html, /(<meta property="og:title" content=")[^"]*(")/, esc(heading));
    html = put(html, /(<meta property="og:description" content=")[^"]*(")/, esc(description));
    html = put(html, /(<meta property="og:url" content=")[^"]*(")/, urls[i]);
    const picture = shared.get(view);
    if (picture) {
      html = put(html, /(<meta property="og:image" content=")[^"]*(")/, `${SITE}${base}${picture.file}`);
      html = put(html, /(<meta property="og:image:alt" content=")[^"]*(")/, esc(picture.alt));
    }
    mkdirSync(`${root}dist/${view}`, { recursive: true });
    writeFileSync(`${root}dist/${view ? `${view}/` : ""}index.html`, html);
    // The overview once more under the address of a hidden view. Its canonical address stays that of the overview.
    if (view === "") for (const h of HIDDEN) { mkdirSync(`${root}dist/${h}`, { recursive: true }); writeFileSync(`${root}dist/${h}/index.html`, html); }
  });
  writeFileSync(`${root}dist/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u}</loc><lastmod>${updatedAt}</lastmod></url>`).join("\n")}\n</urlset>\n`);
  console.log(`prerendered ${views.length} pages, ${shared.size} share pictures and sitemap.xml`);
} finally {
  await server.close();
}
