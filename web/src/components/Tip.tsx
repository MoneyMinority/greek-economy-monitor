/**
 * Explanation on demand: hover, keyboard focus or tap. The text is always in the page for screen readers.
 * It opens in the browser's top layer, so tables and the edges of a phone screen cannot cut it.
 */
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/** Opens a box in the top layer next to its anchor. It closes on Escape, on a press elsewhere, and on scrolling unless it follows the anchor. */
export function usePopover<A extends HTMLElement>(follow = false) {
  const anchor = useRef<A>(null), box = useRef<HTMLSpanElement>(null), timer = useRef(0);
  const [open, setOpen] = useState(false);
  const later = (to: boolean, ms: number) => { clearTimeout(timer.current); timer.current = window.setTimeout(() => setOpen(to), ms); };
  const show = () => { clearTimeout(timer.current); setOpen(true); };
  const hide = () => { clearTimeout(timer.current); setOpen(false); };
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;
    const b = box.current!, close = () => setOpen(false);
    b.showPopover?.();
    const place = () => {
      const r = anchor.current!.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight, edge = document.documentElement.clientWidth;
      if (follow && (r.bottom < 0 || r.top > innerHeight)) return close();
      b.style.left = `${Math.max(8, Math.min(edge - w - 8, r.left + r.width / 2 - w / 2))}px`;
      b.style.top = `${r.top - h - 8 >= 8 ? r.top - h - 8 : r.bottom + 8}px`;
    };
    place();
    const outside = (e: PointerEvent) => { if (!anchor.current!.parentElement!.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); }, scroll = follow ? place : close;
    addEventListener("pointerdown", outside); addEventListener("keydown", key); addEventListener("scroll", scroll, { passive: true, capture: true });
    return () => { b.hidePopover?.(); removeEventListener("pointerdown", outside); removeEventListener("keydown", key); removeEventListener("scroll", scroll, { capture: true }); };
  }, [open]);
  return { anchor, box, open, show, hide, later };
}

export function Tip({ children, tip, label, className = "" }: { /** What the reader sees; an "i" when left out. */ children?: ReactNode; tip: ReactNode; label?: string; className?: string }) {
  const id = useId(), touch = useRef(false);
  const { anchor, box, open, show, hide, later } = usePopover<HTMLButtonElement>();
  return (
    <span className={`tip ${className}`} onClick={(e) => e.stopPropagation()}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") later(true, 80); }}
      onPointerLeave={(e) => { if (e.pointerType === "mouse") later(false, 150); }}>
      <button ref={anchor} type="button" className={children ? "tip-on" : "tip-i"} aria-label={label} aria-describedby={id}
        onPointerDown={(e) => { touch.current = e.pointerType !== "mouse"; }}
        onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) show(); }} onBlur={hide}
        onClick={(e) => { if (touch.current || e.detail === 0) (open ? hide : show)(); else show(); touch.current = false; }}>
        {children ?? <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><circle cx="8" cy="8" r="6.75" fill="none" stroke="currentColor" strokeWidth="1.25" /><path d="M8 7.2v4M8 4.6v.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>}
      </button>
      <span ref={box} id={id} role="tooltip" popover="manual" className={`tip-box${open ? " is-open" : ""}`}>{tip}</span>
    </span>
  );
}
