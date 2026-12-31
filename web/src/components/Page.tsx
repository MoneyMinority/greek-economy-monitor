/** Site frame: masthead, tabs, footer, and the view for the current address. */
import { useEffect, useLayoutEffect, useRef } from "react";
import logo from "../assets/moneyminority-logo.webp?inline";
import { updatedAt } from "../lib/data";
import { period } from "../lib/format";
import { SHOW_RECESSION } from "../lib/features";
import { bySlug } from "../lib/indicators";
import { href, savedScroll, toAnchor, useAddress, useApplied } from "../lib/navigation";
import { pageOf, reportMail } from "../lib/pages";
import { Charts, CHARTS_NAME } from "./Charts";
import { askAgain, Consent } from "./Consent";
import { Detail } from "./Detail";
import { Households } from "./Households";
import { MethodView } from "./Method";
import { Risk, RISK_NAME } from "./Risk";
import { Overview } from "./Overview";

const NEWSLETTER = "https://moneyminority.com/newsletter/";
/** A tab without an address is planned and not shown yet. */
const TABS: { name: string; /** On a phone, so that all tabs fit. Screen readers always get the full name. */ short?: string; hash: string | null }[] = [
  { name: "Επισκόπηση", hash: "" }, { name: "Νοικοκυριά", hash: "households" },
  { name: CHARTS_NAME, short: "Δείκτες", hash: "charts" }, ...(SHOW_RECESSION ? [{ name: RISK_NAME, short: "Ύφεση", hash: "recession" }] : []),
];

/** Puts the reader back where this history entry was left, also while charts are still taking their space. */
function useScroll(address: string) {
  const first = useRef(true);
  useLayoutEffect(() => {
    const target = savedScroll();
    if (target == null) {
      if (!toAnchor() && !first.current) scrollTo(0, 0);
    }
    if (!first.current) document.querySelector("main")!.focus({ preventScroll: true });
    first.current = false;
    if (!target) { if (target === 0) scrollTo(0, 0); return; }
    const go = () => scrollTo(0, target);
    go();
    const watch = new ResizeObserver(go), stop = () => watch.disconnect();
    watch.observe(document.body);
    const user = ["wheel", "touchstart", "pointerdown", "keydown"], timer = setTimeout(stop, 1500);
    user.forEach((e) => addEventListener(e, stop, { once: true, passive: true }));
    return () => { stop(); clearTimeout(timer); user.forEach((e) => removeEventListener(e, stop)); };
  }, [address]);
}

export function Page() {
  const address = useAddress(), applied = useApplied();
  const ind = bySlug(address), tab = ind || address === "methodology" ? null : address === "charts" || address === "households" || (SHOW_RECESSION && address === "recession") ? address : "";
  useScroll(address);
  useEffect(() => { document.title = pageOf(address).title; }, [address]);
  // With very large text the row of tabs can still be wider than a phone. Then only that row scrolls, not the page.
  useEffect(() => { const a = document.querySelector<HTMLElement>(".tabs a[aria-current]"), row = a?.parentElement; if (a && row) row.scrollLeft = a.offsetLeft - (row.clientWidth - a.offsetWidth) / 2; }, [address]);
  return (
    <div className="page">
      <Consent />
      <header className="mast wrap">
        <a className="brand" href="https://moneyminority.com/"><img src={logo} width={120} height={60} alt="The Money Minority" /></a>
        <a className="mast-name" href={href("")}>Data Lab</a>
        <nav className="mast-nav" aria-label="Σύνδεσμοι ιστοτόπου"><a href={NEWSLETTER}>MarketShots</a><a href={href("methodology")} aria-current={address === "methodology" ? "page" : undefined}>Μεθοδολογία</a></nav>
      </header>
      <nav className="tabs" aria-label="Ενότητες"><div className="wrap">
        {TABS.map((t) => t.hash != null && <a key={t.name} href={href(t.hash)} aria-current={tab === t.hash ? "page" : undefined}>{t.short ? <><span className="long">{t.name}</span><span className="short" aria-hidden="true">{t.short}</span></> : t.name}</a>)}
      </div></nav>
      <main tabIndex={-1}>
        {ind ? <Detail key={`${ind.id}:${applied}`} ind={ind} /> : tab === "charts" ? <Charts key={applied} /> : tab === "households" ? <Households key={applied} /> : SHOW_RECESSION && tab === "recession" ? <Risk /> : tab == null ? <MethodView /> : <Overview />}
      </main>
      <footer className="end"><div className="wrap">
        <p>Η οικονομία κάθε εβδομάδα στο email σου. <a href={NEWSLETTER}>Εγγραφή στο MarketShots →</a></p>
        <p className="end-note">Ενημέρωση {period(updatedAt)}. Greek Economy Monitor, MoneyMinority Data Lab. Δεν αποτελεί επενδυτική συμβουλή. <span className="end-links"><a href={href("methodology")}>Μεθοδολογία</a> · <a href={reportMail(address)}>Αναφορά σφάλματος</a> · <button type="button" onClick={askAgain}>Cookies</button></span></p>
      </div></footer>
    </div>
  );
}
