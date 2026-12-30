/**
 * After the reader picks another base year or pay, rows slide to their new place and bars grow or shrink from where
 * they were. Style transitions are not enough: a row that changes place is inserted again and would jump.
 */
import { useLayoutEffect, useRef, type RefObject } from "react";
import { reducedMotion } from "./motion";

interface Was { top: number; bars: Map<string, [left: string, width: string]> }
const TIMING = { duration: 500, easing: "ease-out" };

/** `rows` carry data-row, the marks in them are positioned with left and width in percent. Runs when `key` changes. */
export function useGlide(box: RefObject<HTMLElement | null>, key: string) {
  const was = useRef(new Map<string, Was>());
  useLayoutEffect(() => {
    if (!box.current) return;
    const move = was.current.size > 0 && !reducedMotion(), now = new Map<string, Was>();
    for (const row of box.current.querySelectorAll<HTMLElement>("[data-row]")) {
      const id = row.dataset.row!, old = was.current.get(id), top = row.offsetTop, bars: Was["bars"] = new Map();
      for (const m of row.querySelectorAll<HTMLElement>("[data-mark]")) {
        const to: [string, string] = [m.style.left, m.style.width], from = old?.bars.get(m.dataset.mark!);
        bars.set(m.dataset.mark!, to);
        if (move && from && (from[0] !== to[0] || from[1] !== to[1])) m.animate(to[1] ? { left: [from[0], to[0]], width: [from[1], to[1]] } : { left: [from[0], to[0]] }, TIMING);
        else if (move && old && !from) m.animate({ opacity: [0, 1] }, TIMING);
      }
      if (move && old && old.top !== top) row.animate({ transform: [`translateY(${old.top - top}px)`, "none"] }, TIMING);
      now.set(id, { top, bars });
    }
    was.current = now;
  }, [key]);
}
