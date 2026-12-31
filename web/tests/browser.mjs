/**
 * Checks in a real browser: widths, tabs, tooltips, filters, base year, shared links, history, downloads.
 * Needs a built site and Chrome: npm run build && npm run test:browser. CHROME_PATH says where the browser is.
 * Rules only, no particular values, so that new data do not break it.
 */
import { existsSync, readFileSync } from "node:fs";
import { preview } from "vite";
import puppeteer from "puppeteer-core";

const executablePath = [process.env.CHROME_PATH, "/opt/pw-browsers/chromium", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome"].find((p) => p && existsSync(p));
if (!executablePath) throw new Error("Chrome not found. Set CHROME_PATH.");
/** The recession tab and the leading indicators can be hidden: src/lib/features.ts. */
const RECESSION = readFileSync(new URL("../src/lib/features.ts", import.meta.url), "utf8").includes("SHOW_RECESSION: boolean = true");
const server = await preview({ preview: { port: 4199, strictPort: true }, logLevel: "error" });
const BASE = "http://localhost:4199/greek-economy/";
const browser = await puppeteer.launch({ executablePath, args: ["--no-sandbox"] });
let failed = 0, passed = 0;
const errors = [];
const ok = (what, good, detail = "") => { if (good) passed++; else { failed++; console.log(`FAILED ${what} ${typeof detail === "string" ? detail : JSON.stringify(detail)}`); } };

/** A visitor of their own: no stored choices from other checks. The question about cookies is answered, unless `ask`. */
async function visit(path, width = 1280, touch = false, ask = false) {
  const context = await browser.createBrowserContext();
  await context.overridePermissions("http://localhost:4199", ["clipboard-read", "clipboard-write"]);
  const page = await context.newPage();
  if (!ask) await page.evaluateOnNewDocument(() => { try { localStorage.setItem("datalab-visits", JSON.stringify({ answer: "no", at: Date.now() })); } catch { /* the empty page before the first one */ } });
  page.on("pageerror", (e) => errors.push(`${path}: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && !/favicon/.test(m.text()) && errors.push(`${path}: ${m.text()}`));
  await page.setViewport({ width, height: 900, hasTouch: touch, isMobile: touch });
  await page.goto(BASE + path, { waitUntil: "networkidle0" });
  const text = (s) => page.$$eval(s, (all) => all.map((e) => e.innerText.replace(/[\u00a0\s]+/g, " ").replaceAll("\u2060", "").trim()));
  const wait = (f, ...a) => page.waitForFunction(f, { timeout: 5000 }, ...a).then(() => true, () => false);
  return { page, text, wait, hash: async () => new URL(page.url()).hash, done: () => context.close() };
}
const button = (page, name) => page.evaluateHandle((n) => [...document.querySelectorAll("button")].find((b) => b.innerText.trim() === n || b.querySelector(".long")?.textContent === n), name);
const press = async (page, name) => (await button(page, name)).evaluate((b) => b.click());

const checks = {
  async widths() {
    await Promise.all([320, 360, 375, 390, 430, 768, 1024, 1280, 1440, 1920].map(async (w) => {
      for (const path of ["", "charts/", "charts/#view=table", "households/", "recession/", "real-income/", "gdp-per-capita-pps/", "median-income/", "actual-individual-consumption/", "income-inequality/", "poverty-risk/", "methodology/"]) {
        const v = await visit(path, w, w < 700);
        const r = await v.page.evaluate(() => {
          const row = document.querySelector(".tabs .wrap"), tabs = [...row.querySelectorAll("a")].map((a) => a.getBoundingClientRect());
          return { over: document.documentElement.scrollWidth - innerWidth, scroll: row.scrollWidth - row.clientWidth, first: tabs[0].left, last: tabs.at(-1).right, wide: innerWidth,
            overlap: tabs.some((t, i) => i && t.left < tabs[i - 1].right + 6), size: parseFloat(getComputedStyle(row.querySelector("a")).fontSize), names: [...row.querySelectorAll("a")].map((a) => a.innerText.trim()),
            broken: [...document.querySelectorAll(".fig-note, .risk-now small, .detail-when, .tile-last")].filter((e) => /–\s*$/.test(e.innerText)).length };
        });
        ok(`${w} ${path} no sideways scrolling`, r.over <= 0, r);
        ok(`${w} ${path} all tabs fit`, r.scroll <= 0 && r.first >= 0 && r.last <= r.wide && !r.overlap && r.size >= 14, r);
        const names = w <= 700 ? ["Επισκόπηση", "Νοικοκυριά", "Δείκτες", ...(RECESSION ? ["Ύφεση"] : [])] : ["Επισκόπηση", "Νοικοκυριά", /^\d+ Δείκτες$/, ...(RECESSION ? ["Κίνδυνος ύφεσης"] : [])];
        // innerText also has the full name that only screen readers get.
        ok(`${w} ${path} names of the tabs`, r.names.length === names.length && r.names.every((n, i) => (names[i] instanceof RegExp ? names[i].test(n) : n.endsWith(names[i]))), r.names);
        await v.done();
      }
    }));
  },
  async overview() {
    const v = await visit("");
    ok("headline", (await v.text("h1"))[0] === "Η ελληνική οικονομία με μια ματιά");
    ok("subtitle", (await v.text(".band-sub"))[0] === "Η πορεία της ελληνικής οικονομίας, το βιοτικό επίπεδο των νοικοκυριών και η θέση μας στην Ευρώπη.");
    ok("three statements with their periods", (await v.text(".says button")).length === 3 && (await v.text(".say-when")).every((t) => /\d{4}/.test(t)), await v.text(".say-when"));
    ok("statements are aligned", await v.page.$$eval(".says button", (all) => [".say-num", ".say-foot"].every((s) => new Set(all.map((b) => Math.round(b.querySelector(s).getBoundingClientRect().top))).size === 1)));
    ok("main chart without ranges", (await v.page.$$(".lead-chart .seg")).length === 0);
    for (const n of [1, 2, 0]) { await v.page.evaluate((i) => document.querySelectorAll(".says button")[i].click(), n); ok(`statement ${n + 1} opens its chart`, await v.wait((i) => document.querySelectorAll(".says button")[i].getAttribute("aria-pressed") === "true" && document.querySelector(".lead-own").pathname.endsWith(["/real-gdp/", "/unemployment-rate/", "/hicp-inflation/"][i]), n)); }
    ok("sections in order", JSON.stringify(await v.text(".overview .part > h2, .versus h2")).replace(/Ευρωζώνη[^"]*/, "Ευρωζώνη") === JSON.stringify(["Η οικονομία των νοικοκυριών", "Πόσο απέχουμε από την Ευρώπη;", "Ελλάδα και Ευρωζώνη", "Χρέος, δανεισμός και συναλλαγές με το εξωτερικό", ...(RECESSION ? ["Τι δείχνουν οι πρόδρομες ενδείξεις;"] : [])]), await v.text(".overview .part > h2, .versus h2"));
    ok("figures", (await v.text(".fig h3 a")).map((t) => t.replace(/ ?→/, "")).join() === "Πραγματικό διαθέσιμο εισόδημα,Αποταμίευση νοικοκυριών,Τιμές διαμερισμάτων,Πληθωρισμός τροφίμων" + (RECESSION ? ",Οικονομικό κλίμα,Καταναλωτική εμπιστοσύνη,Οικοδομικές άδειες" : ""), await v.text(".fig h3 a"));
    ok("small charts", (await v.text(".mfig h3 a")).map((t) => t.replace(/ ?→/, "")).join() === "Μισθοί και τιμές,Αγοραστική δύναμη μισθού,Δημόσιο χρέος,Ισοζύγιο τρεχουσών συναλλαγών,Spread ελληνικού 10ετούς", await v.text(".mfig h3 a"));
    ok("the start of the pay charts is written", (await v.text(".minis-pay .fig-note")).every((t) => t.includes("2009")));
    ok("no table on the overview", (await v.page.$(".i-row, input[type=search]")) === null);
    ok("one h1, no skipped heading", await v.page.evaluate(() => { const l = [...document.querySelectorAll("h1, h2, h3, h4")].map((h) => +h.tagName[1]); return l.filter((x) => x === 1).length === 1 && l.every((x, i) => !i || x <= l[i - 1] + 1); }));
    ok("bars match their figures", await v.page.$$eval(".conv-row:not(.conv-top)", (rows) => rows.length === 2 && rows.every((r) => { const plot = r.querySelector(".conv-plot").getBoundingClientRect(), bar = r.querySelector("b").getBoundingClientRect().width, hundred = r.querySelector(".conv-plot i").getBoundingClientRect().left - plot.left; return hundred > 0 && hundred <= plot.width && Math.abs((bar / hundred) * 100 - Number(r.querySelector(".conv-value").textContent)) < 1; })));
    const go = () => v.page.$$eval(".explore", (a) => a.map((x) => x.pathname.replace("/greek-economy", "") + x.hash));
    ok("last links", JSON.stringify(await go()) === JSON.stringify(["/charts/#view=charts", "/households/", "/households/#living-standards", "/charts/#view=charts", "/charts/#view=charts&category=debt-external", ...(RECESSION ? ["/recession/"] : [])]), await go());
    ok("rows", JSON.stringify(await v.page.$$eval(".versus .db-name a", (a) => a.map((x) => x.textContent))) === JSON.stringify(["Ανεργία νέων", "Απασχόληση", "Κίνδυνος φτώχειας ή κοινωνικού αποκλεισμού", "Δεν μπορούν να καλύψουν ένα έκτακτο έξοδο", "Υπερβολικό κόστος στέγασης"]), await v.text(".versus .db-name a"));
    ok("small charts are drawn when they come near", await v.page.$$eval(".mfig", (all) => all.at(-1).querySelector("canvas") === null));
    for (let i = 0; i < 5; i++) {
      await v.page.$$eval(".mfig-canvas", (c, n) => c[n].scrollIntoView({ block: "center" }), i); await v.wait((n) => document.querySelectorAll(".mfig-canvas")[n].querySelector("canvas"), i); await new Promise((r) => setTimeout(r, 300));
      const box = await v.page.$$eval(".mfig-canvas", (c, n) => { const b = c[n].getBoundingClientRect(); return [b.x + b.width * 0.6, b.y + b.height / 2]; }, i); await v.page.mouse.move(...box, { steps: 4 });
      ok(`small chart ${i + 1} tooltip`, await v.wait((n) => /\d{4}[\s\S]*\d,\d/.test(document.querySelectorAll(".mfig-canvas")[n].querySelector(":scope > div:last-child").innerText), i));
    }
    const tip = ".versus-head .tip-i", open = () => document.querySelector(".versus-head .tip-box").classList.contains("is-open");
    await v.page.hover(tip); ok("explanation on hover", await v.wait(open));
    await v.page.mouse.move(5, 5); ok("explanation closes", await v.wait(() => !document.querySelector(".versus-head .tip-box").classList.contains("is-open")));
    await v.page.focus(".versus-with select"); await v.page.keyboard.press("Tab"); ok("explanation on keyboard focus", await v.wait(open));
    await v.page.keyboard.press("Escape"); ok("Escape closes it", !(await v.page.evaluate(open)));
    await v.page.select(".versus-with select", "BG");
    for (const g of ["BG", "DE"]) {
      await v.page.select(".versus-with select", g);
      ok(`${g}: the line says what the difference means`, await v.page.evaluate(() => {
        const n = (t) => Number(t.replace("%", "").replace("−", "-").replace(",", ".")), rules = [-1, 1, -1, -1, -1], rows = [...document.querySelectorAll(".versus .db-row:not(.db-top):not(.db-axis)")];
        return rows.length === 5 && rows.every((r, i) => {
          if (r.classList.contains("db-empty")) return !r.querySelector(".db-line") && r.innerText.includes("Μη διαθέσιμο");
          const [a, b] = [...r.querySelectorAll(".db-val")].map((x) => n(x.textContent)), s = Math.sign(a - b) * rules[i];
          return r.querySelector(".db-line").classList.contains(s > 0 ? "db-favorable" : s < 0 ? "db-unfavorable" : "db-neutral");
        });
      }));
      ok(`${g}: the last link keeps the country`, (await go())[3] === `/charts/#view=table&countries=EL,EA,${g}`, await go());
    }
    await v.page.$$eval(".explore", (a) => a[3].click()); ok("and the table shows it", (await v.wait(() => document.querySelector(".i-row"))) && (await v.text(".charts-with strong"))[0] === "Γερμανία", await v.text(".charts-with"));
    await v.page.goBack(); ok("back to the same country", (await v.wait(() => document.querySelector(".versus"))) && (await v.page.$eval(".versus-with select", (e) => e.value)) === "DE");
    await v.page.$eval(".fig .delta button", (e) => e.scrollIntoView({ block: "center" })); await new Promise((r) => setTimeout(r, 400)); // scrolling closes an explanation, so it has to end before the click
    await v.page.click(".fig .delta button"); ok("the change opens its explanation, not the page", (await v.wait(() => document.querySelector(".fig .tip-box.is-open"))) && !v.page.url().includes("real-income"));
    await v.page.keyboard.press("Escape");
await v.page.click(".fig:nth-child(2) .fig-value"); ok("the whole figure is a link", new URL(v.page.url()).pathname.endsWith("/household-saving-rate/"), v.page.url());
    await v.page.goBack(); ok("back to the overview", await v.wait(() => document.querySelector(".strip")));
    await v.done();
    const m = await visit("", 320, true);
    await m.page.$eval(tip, (e) => e.scrollIntoView({ block: "center" })); await new Promise((r) => setTimeout(r, 200));
    await m.page.tap(tip); ok("explanation on tap", await m.wait(open));
    const box = await m.page.$eval(".versus-head .tip-box", (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, innerWidth - r.right, innerHeight - r.bottom]; });
    ok("explanation stays on the screen", box.every((x) => x >= 0), box);
    await m.page.tap(".versus-keys"); ok("a tap elsewhere closes it", await m.wait(() => !document.querySelector(".versus-head .tip-box").classList.contains("is-open")));
    await m.done();
  },
  async charts() {
    const v = await visit("charts/"), range = () => document.querySelector(".charts-bar [aria-pressed=true]").value;
    ok("ten years first", (await v.page.evaluate(range)) === "10");
    const all = (await v.page.$$(".tile")).length, groups = await v.page.$$eval(".category option:not(optgroup *)", (o) => o.map((x) => x.value).filter(Boolean));
    ok("seven topics", groups.length === 7);
    let sum = 0;
    for (const [i, g] of groups.entries()) {
      const years = ["5", "10", "20", "0"][i % 4];
      await v.page.click(`.charts-bar button[value="${years}"]`); await v.page.select(".category select", g);
      sum += (await v.page.$$(".tile")).length;
      ok(`${g}: one heading, range kept`, (await v.page.$$(".eco-group")).length === 1 && (await v.page.evaluate(range)) === years);
    }
    ok("the topics add up", sum === all, `${sum} ${all}`);
    await v.page.select(".category select", ""); ok("all charts again", (await v.page.$$(".tile")).length === all);
    const type = async (q) => { await v.page.$eval("input[type=search]", (e) => { e.focus(); e.select(); }); await (q ? v.page.type("input[type=search]", q) : v.page.keyboard.press("Backspace")); };
    const seen = () => v.page.evaluate(() => ({ tiles: document.querySelectorAll(".tile").length, rows: document.querySelectorAll(".i-row").length, q: document.querySelector("input[type=search]").value, group: document.querySelector(".category select").value, hash: location.hash, on: document.querySelector(".charts-find .seg [aria-pressed=true]").innerText }));
    await press(v.page, "Πίνακας"); const table = await seen();
    ok("the table has every indicator, once", table.rows === all && table.tiles === 0 && table.hash === "#view=table", table);
    await v.page.select(".category select", "households"); await type("εισόδημα"); const both = await seen();
    ok("search and topic together", both.rows > 0 && both.rows < all && both.hash === "#view=table&category=households", both);
    await press(v.page, "Διαγράμματα"); const same = await seen();
    ok("the charts keep search and topic", same.tiles === both.rows && same.rows === 0 && same.q === both.q && same.group === both.group && same.hash === "#category=households", same);
    await press(v.page, "Πίνακας"); await v.page.click(".i-row"); ok("a row opens its chart", await v.wait(() => document.querySelector(".x-row canvas")));
    await v.page.$eval(".x-row a[href^='/greek-economy/']", (e) => e.click()); ok("and leads to the indicator", await v.wait(() => document.querySelector(".detail")), v.page.url());
    await v.page.goBack(); await v.wait(() => document.querySelector(".i-row")); ok("back restores table, search and topic", JSON.stringify(await seen()) === JSON.stringify(both), await seen());
    await v.page.goForward(); ok("forward opens it again", await v.wait(() => document.querySelector(".detail"))); await v.page.goBack(); await v.wait(() => document.querySelector(".i-row"));
    await v.page.reload({ waitUntil: "networkidle0" }); ok("refresh keeps them", JSON.stringify(await seen()) === JSON.stringify(both), await seen());
    await type("ξξξ"); ok("nothing found says so", (await v.text(".charts-none"))[0]?.startsWith("Δεν βρέθηκε δείκτης."));
    await press(v.page, "Καθαρισμός φίλτρων"); ok("and clears", (await seen()).rows === all && (await seen()).hash === "#view=table", await seen());
    await v.page.focus(".charts-find .seg button"); await v.page.keyboard.press("Enter"); ok("the switch works with the keyboard", (await seen()).tiles === all);
    await v.done();
    for (const [link, rows, tiles, hash] of [["charts/#view=table&category=debt-external", 4, 0, "#view=table&category=debt-external"], ["charts/#view=charts&category=debt-external", 0, 4, "#category=debt-external"], ["charts/?view=table&category=debt-external", 4, 0, "#view=table&category=debt-external"], ["charts/#view=nonsense&category=nothing", 0, all, ""], ["#indicators", all, 0, "#view=table"]]) {
      const o = await visit(link), got = await o.page.evaluate(() => [document.querySelectorAll(".i-row").length, document.querySelectorAll(".tile").length]);
      ok(`link ${link}`, got[0] === rows && got[1] === tiles && (await o.hash()) === hash && new URL(o.page.url()).pathname.endsWith("/charts/"), [got, o.page.url()]); await o.done();
    }
    for (const id of ["living-standards", "hardship"]) for (const w of [1280, 390]) {
      const o = await visit(`households/#${id}`, w, w < 700); await new Promise((r) => setTimeout(r, 300));
      const top = await o.page.$eval(`[id="${id}"]`, (e) => Math.round(e.getBoundingClientRect().top)); ok(`${id} opens in view at ${w}`, top >= -2 && top < 500, String(top)); await o.done();
    }
  },
  async households() {
    const v = await visit("households/"), get = async () => ({ intro: (await v.text(".hh .lede"))[0], b: await v.text(".hh-row b"), sub: (await v.text(".hh-chart figcaption p"))[0], hash: await v.hash(), on: (await v.text(".hh-row[aria-pressed=true] .hh-name"))[0] });
    const start = await get();
    const payTo = (name) => v.page.evaluate((n) => [...document.querySelectorAll('.hh-pay button')].find((b) => b.innerText === n).click(), name), year = '.pick select[aria-label^="Έτος"]', years = () => v.page.$$eval(`${year} option`, (o) => o.map((x) => x.value)), fine = (t, p) => !/κατά [−-]|κατά 0,0%|NaN|undefined/.test(t.intro) && t.intro.includes(p) && t.b.every((x) => /^[+−]?\d+,\d%$/.test(x));
    ok("yearly pay since 2021 first, clean address", start.intro.startsWith("Από το 2021 έως το ") && start.intro.includes("ο μέσος μικτός ετήσιος μισθός") && start.hash === "", start);
    const style = await v.page.$eval(".hh .lede", (e) => ({ n: e.querySelectorAll("strong").length, c: [...e.querySelectorAll("strong")].map((x) => getComputedStyle(x).fontSize === getComputedStyle(e).fontSize), all: document.querySelectorAll(".hh .lede").length }));
    ok("one paragraph, three bold figures of the same size", style.all === 1 && style.n === 3 && style.c.every(Boolean), style);
    ok("closed at first", !(await v.page.$eval(".pay-note", (d) => d.open)));
    await v.page.evaluate(() => [...document.querySelectorAll("button.hh-row")].find((b) => b.innerText.includes("Τρόφιμα")).click());
    ok("another price leaves the paragraph alone", (await get()).intro === start.intro);
    await v.page.evaluate(() => { window.same = true; });
    await v.page.select(year, "2015");
    const later = await get();
    ok("2015 everywhere", later.intro.startsWith("Από το 2015 ") && later.sub.includes("2015 = 100") && later.b.every((x, i) => x !== start.b[i]) && (await v.text(".hh-note"))[0].includes("2015"), later);
    ok("keeps the choice, no reload", later.on.startsWith("Τρόφιμα") && (await v.page.evaluate(() => window.same)));
    ok("address follows", later.hash === "#pay=annual&base=2015&compare=food", later.hash);
    await v.page.reload({ waitUntil: "networkidle0" }); ok("refresh keeps it", JSON.stringify(await get()) === JSON.stringify(later), await get());
    await v.page.$eval(".pay-note", (d) => { d.open = true; }); ok("both kinds of pay from 2015", (await v.text(".pay-note"))[0].includes("Από το 2015 έως το"));
    for (const y of await years()) { await v.page.select(year, y); const t = await get(); ok(`yearly pay, ${y}: text and bars`, t.intro.startsWith(`Από το ${y} `) && fine(t, "ετήσιος μισθός"), t); }
    await v.page.select(year, "2015"); await payTo("Ωρομίσθιο");
    const hourly = await get();
    ok("hourly pay moves text, rows, chart and address", hourly.intro.startsWith("Από το 2015 ") && fine(hourly, "ωρομίσθιο") && hourly.intro.includes("του μέσου ωρομισθίου") && hourly.b.every((x, i) => x !== later.b[i]) && (await v.text(".hh-chart h3"))[0].startsWith("Ωρομίσθιο και") && hourly.hash === "#pay=hourly&base=2015&compare=food", hourly);
    const sources = async () => (await v.text(".hh-chart .main-foot p"))[0];
    ok("source follows the choice", !(await sources()).includes("ετήσιος μισθός"));
    for (let i = 0; i < 6; i++) await payTo(i % 2 ? "Ωρομίσθιο" : "Ετήσιος μισθός");
    ok("switching back and forth keeps everything", JSON.stringify(await get()) === JSON.stringify(hourly), await get());
    await payTo("Ετήσιος μισθός"); ok("and yearly pay is as before, with its source", JSON.stringify(await get()) === JSON.stringify(later) && (await sources()).includes("ετήσιος μισθός")); await payTo("Ωρομίσθιο");
    const only = (await years()).sort().at(-1); await v.page.select(year, only); await payTo("Ετήσιος μισθός");
    if (!(await years()).includes(only)) ok("a year that yearly pay cannot use is named", (await v.text(".hh [role=status]"))[0]?.includes(only) && (await get()).intro.startsWith("Από το 2021 "), await get());
    await payTo("Ωρομίσθιο"); ok("and comes back with hourly pay", (await get()).intro.startsWith(`Από το ${only} `));
    await v.page.focus(".hh-pay button"); await v.page.keyboard.press("Enter"); ok("keyboard switches pay", (await v.page.$eval(".hh-pay button", (b) => b.getAttribute("aria-pressed") === "true" && b === document.activeElement))); await payTo("Ωρομίσθιο");
    for (const y of await years()) { await v.page.select(year, y); const t = await get(); ok(`hourly pay, ${y}: text and bars`, t.intro.startsWith(`Από το ${y} `) && fine(t, "ωρομίσθιο"), t); }
    await v.page.select(year, "2009");
    const row = "button.hh-row", tip = (n) => document.querySelectorAll(".hh-item .tip-box")[n].classList.contains("is-open");
    await v.page.hover(row); ok("a price explains itself on hover", await v.wait(tip, 0));
    ok("both changes and the difference", /Ωρομίσθιο.*%.*Διαφορά [+−]?\d+,\d π\.μ\./.test((await v.text(".hh-item .tip-box"))[0]), await v.text(".hh-item .tip-box"));
    await v.page.mouse.move(5, 5); ok("and closes", await v.wait(() => !document.querySelector(".hh-item .is-open")));
    await v.page.focus(".hh-play button"); await v.page.keyboard.press("Tab"); ok("on keyboard focus", await v.wait(tip, 0));
    await v.page.keyboard.press("Escape"); ok("Escape closes it", await v.wait(() => !document.querySelector(".hh-item .is-open")));
    await v.done();
    const m = await visit("households/", 390, true);
    await m.page.$eval(row, (e) => e.scrollIntoView({ block: "center" })); await new Promise((r) => setTimeout(r, 300));
    await m.page.tap('button.hh-row[aria-pressed="true"]'); ok("on tap", await m.wait(() => document.querySelector(".hh-item .is-open")));
    await m.done();
    const bad = await visit("households/#base=1999&compare=gold");
    ok("a year without data is named, not swapped in silence", (await bad.text(".hh [role=status]"))[0]?.includes("1999") && (await bad.text(".hh .lede"))[0].startsWith("Από το 2021"));
    await bad.done();
    for (const [link, y] of [["#base=2015&compare=food", 2015], ["#compare=food", 2021]]) { const o = await visit(`households/${link}`), t = (await o.text(".hh .lede"))[0]; ok(`${link}: a first link still means hourly pay`, t.startsWith(`Από το ${y} `) && t.includes("ωρομίσθιο"), t); await o.done(); }
  },
  async living() {
    const v = await visit("households/"), heads = () => v.text(".households h2");
    const want = ["Τι αυξήθηκε περισσότερο; Οι μισθοί ή οι τιμές;", "Τι μένει στο νοικοκυριό", "Πώς συγκρίνεται το βιοτικό μας επίπεδο με την Ευρώπη;", "Πώς κατανέμεται το εισόδημα;", "Πόσοι τα βγάζουν δύσκολα πέρα;"], got = await heads();
    ok("five sections in order", want.every((h, i) => got.indexOf(h) >= 0 && (!i || got.indexOf(h) > got.indexOf(want[i - 1]))), got);
    const tile = async (n) => (await v.text(`section:has(#hh-income) .tile:nth-child(${n})`))[0], shape = () => v.page.$eval("section:has(#hh-income)", (e) => e.offsetHeight);
    const real = await tile(1), saving = await tile(2), high = await shape();
    ok("real income first, with source and frequency", /ανά κάτοικο/.test(real) && /nasq_10_ki/.test(real) && /Τριμηνιαία στοιχεία/.test(real), real);
    await press(v.page, "Διάμεσο"); const median = await tile(1);
    ok("the switch changes title, unit, value, source, frequency and link", /τυπικός κάτοικος/.test(median) && /ευρώ ανά έτος/.test(median) && /[\d.]+ € έρευνα \d{4}/.test(median) && /ilc_di03/.test(median) && /Ετήσια στοιχεία/.test(median) && (await v.page.$eval("section:has(#hh-income) .tile h3 a", (a) => a.pathname)).endsWith("/median-income/"), median);
    ok("saving stays as it is, and the page does not jump", (await tile(2)) === saving && Math.abs((await shape()) - high) <= 30, `${high} ${await shape()}`);
    await press(v.page, "Πραγματικό ανά κάτοικο"); ok("and back", (await tile(1)) === real);
    const hover = async (sel, x = 0.6) => { await v.page.$eval(sel, (e) => e.scrollIntoView({ block: "center" })); await new Promise((r) => setTimeout(r, 400)); const b = await (await v.page.$(sel)).boundingBox(); await v.page.mouse.move(b.x + b.width * x, b.y + b.height / 2, { steps: 4 }); await new Promise((r) => setTimeout(r, 300)); return (await v.text(`${sel} > div:last-child`))[0]; };
    const living = "section:has(#hh-living)";
    ok("legend names indicators, not countries", JSON.stringify((await v.text(`${living} .keys span:not(.ref-key)`))) === JSON.stringify(["Κατά κεφαλήν ΑΕΠ (PPS)", "Πραγματική ατομική κατανάλωση (AIC)"]), await v.text(`${living} .keys span`));
    ok("tooltip of the two lines", /^\d{4} \d+ Κα.* \d+ Κα/.test(await hover(`${living} .main-canvas`)), await hover(`${living} .main-canvas`));
    ok("links to both indicators", JSON.stringify(await v.page.$$eval(`${living} .hh-links a`, (a) => a.map((x) => x.pathname.split("/").at(-2)))) === JSON.stringify(["gdp-per-capita-pps", "actual-individual-consumption"]));
    ok("tooltip names the survey and both areas", /έρευνα \d{4}.*%.*Ελλάδα.*%.*Ευρωζώνη/.test(await hover("section:has(#hh-shares) .tile:nth-child(2) .tile-canvas")), await hover("section:has(#hh-shares) .tile:nth-child(2) .tile-canvas"));
    const opened = () => v.page.$$eval(".db-name button", (b) => b.map((x) => x.getAttribute("aria-expanded")).join());
    const settled = () => new Promise((r) => setTimeout(r, 700));
    ok("four rows, all closed", (await opened()) === "false,false,false,false" && (await v.page.$$eval(".db-more", (m) => m.every((x) => x.inert && x.offsetHeight <= 1))), await opened());
    for (let i = 0; i < 4; i++) {
      await v.page.$$eval(".db-item > .db-row", (r, n) => r[n].querySelector(".db-val").click(), i); await settled();
      const at = await v.page.$$eval(".db-item", (all, n) => { const b = all[n].querySelector("button"), more = document.getElementById(b.getAttribute("aria-controls")), a = all[n].getBoundingClientRect(); return { own: all[n].contains(more), below: more.offsetTop > b.offsetTop, chart: !!more.querySelector("canvas"), high: more.offsetHeight, others: all.filter((x, k) => k !== n && x.querySelector(".db-more").offsetHeight > 1).length, seen: a.top >= 0 && a.top < innerHeight }; }, i);
      ok(`row ${i + 1} opens below itself, alone and on the screen`, (await opened()).split(",").map((x) => x === "true").join() === [0, 1, 2, 3].map((k) => k === i).join() && at.own && at.below && at.chart && at.high > 280 && at.others === 0 && at.seen, at);
      ok(`row ${i + 1} gives unit, areas and source`, /Ποσοστό του πληθυσμού, ετήσια στοιχεία\. Ελλάδα Ευρωζώνη.*Πηγή: Eurostat, EU-SILC \(ilc_\w+\)/.test((await v.text(".is-open .hh-past"))[0]), await v.text(".is-open .hh-past"));
      ok(`row ${i + 1} tooltip`, /έρευνα \d{4}.*Ελλάδα.*Ευρωζώνη/.test(await hover(".is-open .hh-past-canvas", 0.7)));
    }
    ok("the comparison is still there", (await v.page.$$(".db-item .dot-EL")).length === 4);
    await v.page.$$eval(".db-item > .db-row", (r) => r[3].querySelector(".db-val").click()); await settled(); ok("a second click closes", (await opened()) === "false,false,false,false");
    await v.page.focus(".db-name button"); await v.page.keyboard.press("Enter"); await settled(); ok("Enter opens", (await opened()).startsWith("true")); await v.page.keyboard.press("Space"); await settled(); ok("Space closes", (await opened()).startsWith("false"));
    await v.done();
    const m = await visit("households/", 390, true);
    await m.page.$eval(".db-name button", (e) => e.scrollIntoView({ block: "center" })); await new Promise((r) => setTimeout(r, 300)); await m.page.tap(".db-name"); ok("a tap opens a row", await m.wait(() => document.querySelector(".is-open .hh-past-canvas canvas")));
    ok("tiles below each other", await m.page.$$eval("section:has(#hh-shares) .tile", ([a, b]) => b.getBoundingClientRect().top >= a.getBoundingClientRect().bottom - 1));
    await m.done();
  },
  async newIndicators() {
    for (const [path, extra] of [["median-income/", "EL,EA,DE"], ["income-inequality/", "EL,EA,PT"], ["poverty-risk/", "EL,EA,BG"], ["actual-individual-consumption/", "EL,DE"]]) {
      const v = await visit(path); await v.wait(() => document.querySelector(".chart-canvas canvas"));
      const page = (await v.text("main"))[0];
      ok(`${path} source, last year and explanation`, /Πηγή: Eurostat.*\((ilc|prc)_\w+\)/.test(page) && /Τελευταία παρατήρηση: (έρευνα )?\d{4}/.test(page) && (await v.page.$(".chart-meta a[href*='/databrowser/view/']")) !== null && (await v.page.$$(".related a")).length >= 3, page.slice(0, 900));
      await v.page.$eval(".about", (d) => { d.open = true; }); ok(`${path} three questions and the last check`, await v.text(".about").then(([t]) => ["Τι μετράει;", "Γιατί μας ενδιαφέρει;", "Τι πρέπει να προσέξω;", "Τελευταίος έλεγχος δεδομένων"].every((x) => t.includes(x))));
      for (const y of ["5", "20", "0", "10"]) { await v.page.click(`.chart-controls button[value="${y}"]`); ok(`${path} range ${y}`, await v.wait((n) => document.querySelector(".chart-controls [aria-pressed=true]").value === n && document.querySelector(".chart-canvas canvas"), y)); }
      await press(v.page, "Περισσότερα"); await v.page.select(".add-country", extra.split(",").at(-1));
      ok(`${path} another country`, await v.wait((n) => document.querySelectorAll(".compare-item").length === n, extra.split(",").length) && (await v.hash()).startsWith(`#countries=${extra}`), await v.hash());
      await press(v.page, "Πίνακας"); ok(`${path} table`, (await v.page.$$(".data-table tbody tr")).length >= 9);
      await v.done();
    }
    const v = await visit("charts/#view=table");
    for (const [q, n] of [["gini", 1], ["arope", 1], ["aic", 1], ["διάμεσο", 1], ["pps", 2]]) { await v.page.$eval("input[type=search]", (e) => { e.focus(); e.select(); }); await v.page.type("input[type=search]", q); ok(`search ${q}`, (await v.page.$$(".i-row")).length === n, await v.text(".i-name")); }
    await v.page.$eval("input[type=search]", (e) => { e.focus(); e.select(); }); await v.page.keyboard.press("Backspace"); await v.page.select(".filters select", "households"); ok("topic filter has the three incomes", (await v.page.$$(".i-row")).length === 6, await v.text(".i-name"));
    await v.done();
  },
  async methodology() {
    const v = await visit("methodology/"), titles = await v.text(".topics summary");
    ok("new questions, changes last", ["Πώς επιλέγονται οι δείκτες;", "Γιατί χρησιμοποιούμε την Ευρωζώνη ως σημείο αναφοράς;", "Ποιους αριθμούς υπολογίζουμε εμείς;", "Ποιος βρίσκεται πίσω από το Data Lab;"].every((t) => titles.includes(t)) && titles.at(-1) === "Ιστορικό αλλαγών και διορθώσεων", titles);
    await v.page.$$eval(".topics details", (d) => d.forEach((x) => { x.open = true; }));
    ok("twelve formulas", (await v.page.$$(".formulas tbody tr")).length === 12); ok("changes have a date, a reason and links", (await v.text(".changes li")).every((t) => /^\d+ \S+ \d{4} .*Αιτιολόγηση: /.test(t)) && (await v.page.$$(".changes a")).length > 0, await v.text(".changes li"));
    await v.page.click(".changes a"); ok("a changed indicator opens", await v.wait(() => document.querySelector(".detail"))); await v.done();
    const m = await visit("methodology/", 360, true); await m.page.$$eval(".topics details", (d) => d.forEach((x) => { x.open = true; })); ok("open answers fit a phone", (await m.page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0); await m.done();
    for (const [path, want] of [["", ""], ["charts/", "charts/"], ["methodology/", "methodology/"], ["wages/#from=2008&to=2012", "wages/"], ["households/#pay=hourly&base=2015", "households/"]]) {
      const o = await visit(path), u = new URL(await o.page.$eval(".end-links a:last-of-type", (a) => a.href)), body = u.searchParams.get("body").split("\r\n");
      ok(`mail from ${path || "the overview"}`, u.protocol === "mailto:" && u.searchParams.get("subject") === "Data Lab – Αναφορά σφάλματος" && body[1] === `https://moneyminority.com/greek-economy/${want}` && JSON.stringify(await o.text(".end-links")) === JSON.stringify(["Μεθοδολογία · Αναφορά σφάλματος · Cookies"]), body); await o.done();
    }
  },
  async recession() {
    const v = await visit("recession/");
    if (!RECESSION) {
      ok("a hidden tab opens the overview at its own address", await v.wait(() => location.pathname === "/greek-economy/" && document.querySelector(".overview") && document.querySelector(".tabs [aria-current]")?.innerText === "Επισκόπηση"), v.page.url());
      ok("nothing leads to it", !(await v.page.$$eval("a", (a) => a.some((x) => x.href.includes("recession")))) && !/ύφεσ|πρόδρομ/i.test((await v.text("body"))[0]));
      const file = await (await fetch(`${BASE}recession/`)).text(), map = await (await fetch(`${BASE}sitemap.xml`)).text();
      ok("search engines are sent to the overview", file.includes('rel="canonical" href="https://moneyminority.com/greek-economy/"') && !map.includes("recession"));
      await v.page.click(".tabs a:nth-child(2)"); await v.wait(() => location.pathname.endsWith("/households/")); await v.page.goBack(); ok("and back works", await v.wait(() => location.pathname === "/greek-economy/" && document.querySelector(".overview")), v.page.url());
      return v.done();
    }
    ok("14 rows in three groups", (await v.page.$$(".risk-row")).length === 14 && JSON.stringify(await v.text(".risk-list > h2")) === JSON.stringify(["Πρόδρομες ενδείξεις", "Πραγματική οικονομία", "Τράπεζες και αγορές"]));
    ok("intro", (await v.text(".lede"))[0].startsWith("Παρακολούθησε 14 οικονομικούς δείκτες"));
    ok("new name", (await v.text(".risk-name")).some((n) => n.startsWith("Ανεργία σε σχέση με το χαμηλό 12μήνου")) && !(await v.text("main"))[0].includes("Άνοδος της ανεργίας"));
    await v.page.click(".risk-row"); ok("a row opens its chart", await v.wait(() => document.querySelector(".risk-canvas canvas")));
    await v.done();
  },
  async links() {
    const v = await visit("unemployment-rate/#countries=EL,ES,PT&range=20y");
    const state = () => v.page.evaluate(() => ({ keys: [...document.querySelectorAll(".chart > .keys span")].map((e) => e.innerText.trim()), range: [...document.querySelectorAll(".chart-controls [aria-pressed=true]")].map((e) => e.value), hash: location.hash }));
    await v.wait(() => document.querySelector(".chart-canvas canvas"));
    const first = await state();
    ok("shared link opens as sent", JSON.stringify(first) === JSON.stringify({ keys: ["Ελλάδα", "Ισπανία", "Πορτογαλία"], range: ["20"], hash: "#countries=EL,ES,PT&range=20y" }), first);
    await v.page.reload({ waitUntil: "networkidle0" }); ok("refresh keeps it", JSON.stringify(await state()) === JSON.stringify(first), await state());
    const entries = await v.page.evaluate(() => history.length);
    await press(v.page, "Περισσότερα"); await press(v.page, "Πίνακας"); await v.page.click('.chart-controls button[value="5"]');
    const second = await state();
    ok("address follows without history entries", second.hash === "#countries=EL,ES,PT&range=5y&show=table" && (await v.page.evaluate(() => history.length)) === entries, second);
    await press(v.page, "Κοινοποίηση"); ok("says that the link was copied", await v.wait(() => document.querySelector(".copied")?.textContent === "Ο σύνδεσμος αντιγράφηκε"));
    ok("copies the open address", (await v.page.evaluate(() => navigator.clipboard.readText())) === v.page.url(), await v.page.evaluate(() => navigator.clipboard.readText()));
    ok("the message goes away", await v.wait(() => !document.querySelector(".copied")));
    await v.page.click(".related a"); await v.page.waitForNetworkIdle(); await v.page.goBack(); await v.wait(() => document.querySelector(".data-table"));
    ok("back restores the chart", JSON.stringify(await state()) === JSON.stringify(second), await state());
    await v.page.goForward(); ok("forward works", await v.wait(() => !location.pathname.includes("unemployment-rate/") || location.pathname.includes("youth")));
    await v.done();
    const own = await visit("industrial-production/#countries=EL,EA&from=2008&to=2012&view=index");
    ok("own years and unit", (await own.text(".chart-controls [aria-pressed=true]"))[0] === "2008 έως 2012" && (await own.text(".chart-sub"))[0].includes("2021 = 100"));
    await press(own.page, "Περισσότερα"); await own.page.evaluate(() => { URL.createObjectURL = ((f) => (b) => { window.saved = b; return f(b); })(URL.createObjectURL); });
    await press(own.page, "CSV"); ok("CSV keeps machine dates", /^period,EL,EA\n2008-01,/.test(await own.page.evaluate(() => window.saved.text())));
    await press(own.page, "Λήψη εικόνας"); ok("image export opens", await own.wait(() => document.querySelector(".export-view img")?.naturalWidth === 1600));
    await own.done();
    for (const [link, path, test] of [
      ["#charts", "charts/", ".charts-bar"], ["#households", "households/", ".hh"], ["#recession", RECESSION ? "recession/" : "greek-economy/", RECESSION ? ".risk" : ".overview"], ["recession/", RECESSION ? "recession/" : "greek-economy/", RECESSION ? ".risk" : ".overview"], ["#building-permits", "building-permits/", ".detail"], ["#economy", "charts/", ".charts-bar"],
      ["#real-gdp/DE-IT", "real-gdp/", ".key-C2"], ["real-gdp/#DE-IT", "real-gdp/", ".key-C2"], ["#unemployment-rate?countries=EL,ES&range=20y", "unemployment-rate/", ".key-C1"],
    ]) { const o = await visit(link); ok(`old link ${link}`, (await o.wait((s) => document.querySelector(s), test)) && new URL(o.page.url()).pathname.endsWith(`/${path}`), o.page.url()); await o.done(); }
    for (const link of ["unemployment-rate/#countries=XX,%E0&range=9y&from=2020&to=1990&view=foo&show=bar", "household-saving-rate/#countries=EL,MT", "wages/#from=1950&to=1955", "tourism-nights/#countries=EA", "ecb-deposit-rate/#countries=EL,DE", "#nothing?x=1"]) {
      const o = await visit(link); ok(`strange link ${link}`, await o.wait(() => document.querySelector(".chart, .band")), link);
      if (link.includes("MT")) { await press(o.page, "Περισσότερα"); ok("names the country without data", await o.wait(() => document.querySelector(".compare-missing")?.textContent.includes("Μάλτα"))); }
      if (link.includes("1950")) ok("years without data say so", (await o.text(".chart .state"))[0]?.includes("Δεν υπάρχουν στοιχεία"));
      await o.done();
    }
  },
  async visits() {
    for (const w of [320, 390, 1280]) {
      const v = await visit("", w, w < 700, true);
      const s = await v.page.evaluate(() => { const c = document.querySelector(".consent"), b = [...c.querySelectorAll("button")].map((x) => { const y = getComputedStyle(x), r = x.getBoundingClientRect(); return [Math.round(r.width), r.height, y.color, y.backgroundColor, y.fontWeight].join(); }); return { b, high: c.offsetHeight, wide: c.getBoundingClientRect().right <= innerWidth, over: document.documentElement.scrollWidth - innerWidth }; });
      ok(`${w} one line, the two answers look the same`, s.b.length === 2 && s.b[0] === s.b[1] && s.over <= 0 && s.high <= 40 && s.wide, s);
      await press(v.page, "Όχι"); ok(`${w} closes`, (await v.page.$(".consent")) === null);
      await v.page.reload({ waitUntil: "networkidle0" }); ok(`${w} does not ask twice`, (await v.page.$(".consent")) === null);
      await press(v.page, "Cookies"); ok(`${w} the footer asks again`, (await v.page.$(".consent")) !== null);
      await v.done();
    }
    const local = await visit("", 1280, false, true); await press(local.page, "Ναι");
    ok("a local copy never measures", await local.page.evaluate(() => !window.dataLayer && !document.querySelector("script[src*=googletagmanager]"))); await local.done();
    // The live address, answered from the built files. Google is never reached.
    const context = await browser.createBrowserContext(), page = await context.newPage(), google = [];
    await page.setRequestInterception(true);
    page.on("request", async (r) => {
      const u = new URL(r.url());
      if (u.protocol === "data:" || u.protocol === "blob:") return r.continue();
      if (u.hostname !== "moneyminority.com") { google.push(u.href); return r.respond({ status: 200, contentType: "text/javascript", body: "" }); }
      const f = await fetch(`http://localhost:4199${u.pathname}`); return r.respond({ status: f.status, contentType: f.headers.get("content-type") ?? "", body: Buffer.from(await f.arrayBuffer()) });
    });
    const open = () => page.goto("https://moneyminority.com/greek-economy/households/", { waitUntil: "networkidle0" });
    const sent = () => page.evaluate(() => (window.dataLayer ?? []).map((a) => [...a]).filter((a) => a[0] === "event" || a[0] === "config").map((a) => [a[1], a[2]?.choice ?? ""].join(":")));
    const cookies = () => page.evaluate(() => document.cookie);
    await open(); ok("nothing before the answer", google.length === 0 && (await page.evaluate(() => !window.dataLayer)), google);
    await press(page, "Όχι"); await press(page, "Ωρομίσθιο"); await open(); ok("nothing after a no", google.length === 0 && (await page.evaluate(() => !window.dataLayer)), google);
    await press(page, "Cookies"); await press(page, "Ναι"); await press(page, "Ωρομίσθιο");
    ok("a yes loads Google once and counts the choice", google.length === 1 && google[0].includes("gtag/js?id=G-") && /^G-\w+:,household_choice:hourly$/.test((await sent()).join()), [google, await sent()]);
    ok("no advertising", await page.evaluate(() => { const c = window.dataLayer.map((a) => [...a]).filter((a) => a[0] === "consent"); return c[0][1] === "default" && Object.values(c[0][2]).every((x) => x === "denied") && JSON.stringify(c[1][2]) === '{"analytics_storage":"granted"}'; }));
    await open(); ok("the next visit loads it by itself", google.length === 2 && (await page.$(".consent")) === null, google);
    await page.evaluate(() => { document.cookie = "_ga=x; path=/"; }); await press(page, "Cookies"); await press(page, "Όχι"); await press(page, "Ετήσιος μισθός");
    ok("a changed mind stops it and removes the cookie", !(await cookies()).includes("_ga") && (await sent()).length === 1 && (await page.evaluate(() => Object.entries(window).some(([k, x]) => k.startsWith("ga-disable-") && x === true))), [await cookies(), await sent()]);
    await page.evaluate(() => localStorage.setItem("datalab-visits", JSON.stringify({ answer: "no", at: Date.now() - 181 * 864e5 }))); await open(); ok("asks again after six months", (await page.$(".consent")) !== null);
    await context.close();
  },
  async motion() {
    // Chrome under test can ask for less motion: then everything is in place at once.
    for (const less of [false, true]) {
      const name = less ? "less motion" : "motion", context = await browser.createBrowserContext(), page = await context.newPage();
      page.on("pageerror", (e) => errors.push(`motion: ${e.message}`));
      await page.setViewport({ width: 1280, height: 900 });
      await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: less ? "reduce" : "no-preference" }]);
      await page.goto(BASE, { waitUntil: "networkidle0" });
      const ink = () => page.$eval(".main-canvas canvas", (c) => { const d = c.getContext("2d").getImageData(c.width * 0.6, 0, c.width * 0.4, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] && d[i + 2] - d[i] > 80) n++; return n; });
      // Below the fold the lines wait; with less motion they are there.
      await page.evaluate(() => scrollTo(0, 0));
      await page.setViewport({ width: 1280, height: 420 }); await page.reload({ waitUntil: "networkidle0" });
      const before = await ink();
      await page.$eval(".main-canvas", (e) => e.scrollIntoView({ block: "center", behavior: "instant" })); await new Promise((r) => setTimeout(r, 2600));
      const after = await ink();
      ok(`${name}: the main chart ends complete`, after > 300 && (less ? before === after : before < after / 4), { before, after });
      const moving = (s) => page.evaluate((q) => document.getAnimations().filter((a) => a.effect.target.closest?.(q)).length, s);
      await page.select(".versus-with select", "DE"); ok(`${name}: dots`, ((await moving(".db-plot")) > 0) === !less);
      await page.goto(`${BASE}households/`, { waitUntil: "networkidle0" });
      await page.select("select[aria-label='Έτος αφετηρίας']", "2009"); ok(`${name}: bars`, ((await moving(".hh-rows")) > 0) === !less);
      await new Promise((r) => setTimeout(r, 700)); ok(`${name}: bars rest`, (await moving(".hh-rows")) === 0);
      await context.close();
    }
  },
  async playback() {
    const v = await visit("households/#pay=annual&base=2009"), b = () => v.text(".hh-rows .hh-row b"), start = await b(), intro = await v.text(".hh .lede");
    const names = await v.text(".hh-row .hh-name");
    await press(v.page, "Δες το χρονιά χρονιά"); ok("starts one year after the base", await v.wait(() => document.querySelector(".hh-year b")?.textContent === "2010"));
    ok("the rows show that year, in the same order", JSON.stringify(await b()) !== JSON.stringify(start) && JSON.stringify(await v.text(".hh-row .hh-name")) === JSON.stringify(names) && JSON.stringify(await v.text(".hh .lede")) === JSON.stringify(intro));
    ok("bars stay inside", await v.page.$$eval(".hh-plot > *", (all) => all.every((e) => { const l = parseFloat(e.style.left), w = parseFloat(e.style.width) || 0; return l >= -0.01 && l + w <= 100.01; })));
    ok("goes on", await v.wait(() => Number(document.querySelector(".hh-year b")?.textContent) > 2010));
    await press(v.page, "Σταμάτημα"); ok("stop brings the newest values back", (await v.page.$(".hh-year")) === null && JSON.stringify(await b()) === JSON.stringify(start));
    await press(v.page, "Δες το χρονιά χρονιά"); await v.page.select("select[aria-label='Έτος αφετηρίας']", "2021"); ok("another base year ends it", (await v.page.$(".hh-year")) === null);
    const from = await b(); await press(v.page, "Δες το χρονιά χρονιά");
    ok("ends by itself with the newest values", (await v.page.waitForFunction(() => !document.querySelector(".hh-year"), { timeout: 15000 }).then(() => true, () => false)) && JSON.stringify(await b()) === JSON.stringify(from));
    await v.done();
  },
};
const only = process.argv.slice(2);
await Promise.all(Object.entries(checks).filter(([n]) => !only.length || only.includes(n)).map(async ([n, f]) => { try { await f(); } catch (e) { ok(n, false, e.stack); } }));
ok("no errors in the console", errors.length === 0, [...new Set(errors)].slice(0, 5));
console.log(`${passed} passed, ${failed} failed`);
await browser.close(); await server.close();
process.exit(failed ? 1 : 0);
