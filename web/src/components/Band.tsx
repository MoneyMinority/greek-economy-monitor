/** The pale blue opening of a page. The overview has a larger one with its statements. */
import type { ReactNode } from "react";

export function Band({ children }: { children: ReactNode }) {
  return <section className="band band-page"><div className="wrap">{children}</div></section>;
}
