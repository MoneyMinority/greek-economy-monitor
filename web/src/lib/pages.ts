/**
 * Title and description of every address, for search engines, shared links and the browser tab.
 * They hold no value, because a search engine or an old post would keep showing it after the next update.
 */
import { info, sourceName } from "./data";
import { bySlug, INDICATORS } from "./indicators";
import { VIEWS } from "./navigation";
import { ROWS } from "./recession";

const SITE = "MoneyMinority Data Lab";
const HOME = {
  title: "Η ελληνική οικονομία με μια ματιά",
  description: "Μισθοί, τιμές, ανεργία, ανάπτυξη και άλλοι δείκτες για την ελληνική οικονομία, με σύγκριση με την Ευρωζώνη. Επίσημα στοιχεία από Eurostat και ΕΚΤ.",
};
const TABS: Record<string, { title: string; description: string }> = {
  charts: { title: `${INDICATORS.length} δείκτες για την ελληνική οικονομία`, description: "Διαγράμματα για την ανάπτυξη, την εργασία, τους μισθούς, τις τιμές, την κατοικία και το χρέος, με σύγκριση με την Ευρωζώνη και άλλες χώρες." },
  households: { title: "Μισθοί, τιμές και εισόδημα των νοικοκυριών", description: "Πόσο ακρίβυναν τα τρόφιμα, τα ενοίκια και η ενέργεια, πόσο αυξήθηκε το ωρομίσθιο και πόσα νοικοκυριά στην Ελλάδα δυσκολεύονται με τα έξοδα." },
  recession: { title: "Κίνδυνος ύφεσης στην Ελλάδα", description: `${ROWS.length} οικονομικοί δείκτες δίπλα στις προηγούμενες υφέσεις στην Ελλάδα. Δεν αποτελούν πρόβλεψη.` },
  methodology: { title: "Μεθοδολογία", description: "Από πού προέρχονται τα στοιχεία για την ελληνική οικονομία, πώς υπολογίζονται οι μεταβολές και κάθε πότε ενημερώνεται η σελίδα." },
};
/** Their names already say whose they are. */
const NAMED = ["bond_spread", "ecb_deposit_rate"];

export function pageOf(view: string): { title: string; heading: string; description: string } {
  const ind = bySlug(view), tab = ind ? undefined : TABS[view] ?? HOME;
  if (tab) return { title: `${tab.title} | ${SITE}`, heading: tab.title, description: tab.description };
  const f = info(ind!.id), both = f?.headline_values.EL && f.headline_values.EA;
  const heading = NAMED.includes(ind!.id) ? ind!.name : `${ind!.name} στην Ελλάδα`;
  return { title: `${heading} | ${SITE}`, heading,
    description: `${ind!.title} Η τελευταία τιμή, διάγραμμα${both ? " με σύγκριση με την Ευρωζώνη" : ""} και εξήγηση με απλά λόγια.${f ? ` Πηγή: ${sourceName(f)}.` : ""}` };
}

/** The address that moneyminority.com/contact-me/ gives. */
const CONTACT = "sterg@moneyminority.com", LIVE = "https://moneyminority.com/greek-economy/";
/** A mail with the page filled in. Only the public address of the page: the reader's own choices, after "#", stay out. */
export function reportMail(view: string): string {
  const body = ["Σελίδα:", VIEWS.includes(view) ? `${LIVE}${view}/` : LIVE, "", "Περιγραφή σφάλματος:", "", "", "Σχετική πηγή (προαιρετικά):", ""].join("\r\n");
  return `mailto:${CONTACT}?subject=${encodeURIComponent("Data Lab – Αναφορά σφάλματος")}&body=${encodeURIComponent(body)}`;
}
