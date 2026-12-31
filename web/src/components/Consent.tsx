/** One small line in the corner that asks before visits are measured. Both answers look the same and take one click; the footer opens it again. */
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
    <section className="consent" aria-label="Cookies για στατιστικά">
      <p><a href="https://moneyminority.com/privacy-policy/">Cookies</a> για στατιστικά (Google);</p>
      <button type="button" aria-label="Όχι στα cookies" onClick={() => give("no")}>Όχι</button><button type="button" aria-label="Ναι στα cookies" onClick={() => give("yes")}>Ναι</button>
    </section>
  );
}
