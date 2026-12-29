/**
 * After `vite build`: writes the overview into dist/index.html, so that search engines and
 * readers without JavaScript get the text and the latest values. In the browser React replaces it.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { createServer } from "vite";

const root = fileURLToPath(new URL(".", import.meta.url));
const file = `${root}dist/index.html`;
// A shared link to one indicator must not flash the overview before React starts.
const CLEAR = '<script>if(location.hash.length>1)document.getElementById("root").textContent=""</script>';
const EMPTY = '<div id="root"></div>';

globalThis.location = { hash: "", href: "" }; // the overview is the address without a hash
const server = await createServer({ root, mode: "production", appType: "custom", server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true } });
try {
  const { Page } = await server.ssrLoadModule("/src/components/Page.tsx");
  const body = renderToString(createElement(Page));
  const html = readFileSync(file, "utf8");
  if (!html.includes(EMPTY)) throw new Error("dist/index.html has no empty root");
  writeFileSync(file, html.replace(EMPTY, () => `<div id="root">${body}</div>${CLEAR}`));
  console.log(`prerendered dist/index.html (${Math.round(body.length / 1024)} kB)`);
} finally {
  await server.close();
}
