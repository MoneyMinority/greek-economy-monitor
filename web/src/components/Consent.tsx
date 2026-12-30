/** Asks before visits are measured. Both answers look the same and take one click; the footer opens it again. */
import { useEffect, useState } from "react";
import { answer, setAnswer } from "../lib/visits";

const OPEN = "datalab:ask";
export const askAgain = () => dispatchEvent(new Event(OPEN));

export function Consent() {
  // Closed in the files that the build writes: only the browser knows the answer.
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setOpen(answer() == null);
    const ask = () => setOpen(true);
    addEventListener(OPEN, ask);
    return () => removeEventListener(OPEN, ask);
  }, []);
  if (!open) return null;
  const give = (a: "yes" | "no") => { setAnswer(a); setOpen(false); };
  return (
    <section className="consent" aria-label="Cookies για τη μέτρηση επισκέψεων"><div className="wrap">
      <p><strong>Να μετράμε την επίσκεψή σου;</strong> Με το Google Analytics βλέπουμε ποιες σελίδες διαβάζονται περισσότερο. Χρησιμοποιεί cookies. Αν δεν θέλεις, όλα λειτουργούν κανονικά. <a href="https://moneyminority.com/privacy-policy/">Πολιτική απορρήτου</a></p>
      <div className="consent-answers"><button type="button" onClick={() => give("no")}>Δεν δέχομαι</button><button type="button" onClick={() => give("yes")}>Δέχομαι</button></div>
    </div></section>
  );
}
