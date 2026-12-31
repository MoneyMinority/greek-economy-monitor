/**
 * Draws the share picture of every indicator with Chrome, called by prerender.mjs. Returns the addresses that worked.
 * Without a browser the pages keep the general picture: a missing picture must never stop new data from going out.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import puppeteer from "puppeteer-core";

export const chrome = () => [process.env.CHROME_PATH, "/opt/pw-browsers/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome"].find((p) => p && existsSync(p));
const inline = (file, type) => `data:${type};base64,${readFileSync(file).toString("base64")}`;

export async function pictures(root, cards, style) {
  const made = new Map();
  let browser;
  try {
    const executablePath = chrome();
    if (!executablePath) throw new Error("Chrome not found");
    const fonts = readFileSync(`${root}src/styles/fonts.css`, "utf8").replace(/url\((\.\.\/\.\.\/[^)]+)\)/g, (_, f) => `url(${inline(`${root}src/styles/${f}`, "font/woff2")})`);
    const logo = `<img class="logo" src="${inline(`${root}src/assets/moneyminority-logo.webp`, "image/webp")}">`;
    browser = await puppeteer.launch({ executablePath, args: ["--no-sandbox"] });
    const page = await browser.newPage();
    await page.setViewport({ width: 1200, height: 630 });
    await page.setContent(`<!doctype html><html lang="el"><style>${fonts}${style}</style><body></body></html>`);
    for (const { view, alt, html } of cards) {
      await page.evaluate(async (h) => { document.body.innerHTML = h; await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())); }, logo + html);
      const png = await page.screenshot({ type: "png" });
      mkdirSync(`${root}dist/${view}`, { recursive: true });
      writeFileSync(`${root}dist/${view}/share.png`, png);
      // Networks keep a picture by its address, so new content gets a new one.
      made.set(view, { alt, file: `${view}/share.png?v=${createHash("sha256").update(style + html).digest("hex").slice(0, 8)}` });
    }
  } catch (e) {
    console.log(`::warning::Share pictures: ${made.size} of ${cards.length} drawn, the other pages keep the general one. ${e.message}`);
  } finally {
    await browser?.close().catch(() => {});
  }
  return made;
}
