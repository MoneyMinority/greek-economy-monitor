/** Site frame: masthead, tabs, footer, and the view for the current address. */
import { useEffect, useState } from "react";
import logo from "../assets/moneyminority-logo.webp?inline";
import { updatedAt } from "../lib/data";
import { period } from "../lib/format";
import { setCountries } from "../lib/countries";
import { bySlug } from "../lib/indicators";
import { Detail } from "./Detail";
import { Economy } from "./Economy";
import { Method } from "./Method";
import { Overview } from "./Overview";

const SITE = "MoneyMinority Data Lab";
const TABS: { name: string; hash: string | null }[] = [
  { name: "Επισκόπηση", hash: "" }, { name: "Ελληνική οικονομία", hash: "economy" },
  { name: "Νοικοκυριά", hash: null }, { name: "Κίνδυνος ύφεσης", hash: null },
];

/** Addresses are hashes, because WordPress must not have to route anything below the folder. */
function useAddress() {
  const read = () => {
    const [view, countries] = location.hash.slice(1).split("/");
    if (countries) setCountries(countries.split("-"));
    return view;
  };
  const [address, set] = useState(read);
  useEffect(() => {
    const show = () => { set(read()); scrollTo(0, 0); };
    // Inside an embedded frame "#x" can resolve against the host page, so set the hash directly.
    const follow = (e: MouseEvent) => {
      const href = (e.target as Element).closest?.("a")?.getAttribute("href");
      if (e.defaultPrevented || !href?.startsWith("#") || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (location.hash.slice(1) === href.slice(1)) scrollTo(0, 0); else location.hash = href;
    };
    addEventListener("hashchange", show);
    addEventListener("click", follow);
    return () => { removeEventListener("hashchange", show); removeEventListener("click", follow); };
  }, []);
  return address;
}

export function Page() {
  const address = useAddress();
  const ind = bySlug(address), economy = address === "economy";
  useEffect(() => { document.title = `${ind ? ind.name : economy ? "Ελληνική οικονομία" : "Η ελληνική οικονομία με μια ματιά"} | ${SITE}`; }, [address]);
  const toMethod = (e: React.MouseEvent) => { e.preventDefault(); document.getElementById("method")!.scrollIntoView(); };
  return (
    <div className="page">
      <header className="mast wrap">
        <a className="brand" href="https://moneyminority.com/"><img src={logo} width={120} height={60} alt="The Money Minority" /></a>
        <a className="mast-name" href="#">Data Lab</a>
        <nav className="mast-nav" aria-label="Σύνδεσμοι ιστοτόπου"><a href="https://moneyminority.com/newsletter/">MarketShots</a><a href="#method" onClick={toMethod}>Μεθοδολογία</a></nav>
      </header>
      <nav className="tabs wrap" aria-label="Ενότητες">
        {TABS.map((t) => t.hash == null
          ? <span key={t.name} className="tab-soon">{t.name} <small>σύντομα</small></span>
          : <a key={t.name} href={`#${t.hash}`} aria-current={!ind && economy === (t.hash === "economy") ? "page" : undefined}>{t.name}</a>)}
      </nav>
      <main>
        {ind ? <Detail key={ind.id} ind={ind} /> : economy ? <Economy /> : <Overview />}
        <div className="wrap"><Method /></div>
      </main>
      <footer className="end"><div className="wrap">
        <p className="end-lead">Η οικονομία κάθε εβδομάδα στο email σου.</p>
        <a href="https://moneyminority.com/newsletter/">Εγγραφή στο MarketShots</a>
        <p className="end-note">Ενημέρωση {period(updatedAt, true)}. Greek Economy Monitor, MoneyMinority Data Lab. Δεν αποτελεί επενδυτική συμβουλή.</p>
      </div></footer>
    </div>
  );
}
