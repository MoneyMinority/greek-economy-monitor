/** Legend entry for Greece. The red one always comes with words, so colour is never the only signal. */
export const WORSE = "σε χειρότερη θέση";
export function GreeceKey({ worse, mark = "key key-EL" }: { worse: boolean; mark?: string }) {
  return <span className={worse ? "lags" : undefined}><i className={mark} />Ελλάδα{worse && `, ${WORSE}`}</span>;
}
