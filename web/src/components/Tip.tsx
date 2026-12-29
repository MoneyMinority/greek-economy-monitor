/**
 * Explanation on demand: hover, keyboard focus or tap. The text is always in the page for screen readers.
 * It opens in the browser's top layer, so tables and the edges of a phone screen cannot cut it.
 */
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export function Tip({ children, tip, label, className = "" }: { /** What the reader sees; an "i" when left out. */ children?: ReactNode; tip: ReactNode; label?: string; className?: string }) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null), box = useRef<HTMLSpanElement>(null), timer = useRef(0), touch = useRef(false);
  const [open, setOpen] = useState(false);
  const show = () => { clearTimeout(timer.current); setOpen(true); };
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!open) return;
    const b = box.current!, close = () => setOpen(false);
    b.showPopover?.();
    const r = button.current!.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight, edge = document.documentElement.clientWidth;
    b.style.left = `${Math.max(8, Math.min(edge - w - 8, r.left + r.width / 2 - w / 2))}px`;
    b.style.top = `${r.top - h - 8 >= 8 ? r.top - h - 8 : r.bottom + 8}px`;
    const outside = (e: PointerEvent) => { if (!button.current!.parentElement!.contains(e.target as Node)) close(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    addEventListener("pointerdown", outside); addEventListener("keydown", key); addEventListener("scroll", close, { passive: true, capture: true });
    return () => { b.hidePopover?.(); removeEventListener("pointerdown", outside); removeEventListener("keydown", key); removeEventListener("scroll", close, { capture: true }); };
  }, [open]);
  return (
    <span className={`tip ${className}`} onClick={(e) => e.stopPropagation()}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") { clearTimeout(timer.current); timer.current = window.setTimeout(show, 80); } }}
      onPointerLeave={(e) => { if (e.pointerType === "mouse") { clearTimeout(timer.current); timer.current = window.setTimeout(() => setOpen(false), 150); } }}>
      <button ref={button} type="button" className={children ? "tip-on" : "tip-i"} aria-label={label} aria-describedby={id}
        onPointerDown={(e) => { touch.current = e.pointerType !== "mouse"; }}
        onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) show(); }} onBlur={() => setOpen(false)}
        onClick={(e) => { if (touch.current || e.detail === 0) setOpen(!open); else show(); touch.current = false; }}>
        {children ?? <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><circle cx="8" cy="8" r="6.75" fill="none" stroke="currentColor" strokeWidth="1.25" /><path d="M8 7.2v4M8 4.6v.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>}
      </button>
      <span ref={box} id={id} role="tooltip" popover="manual" className={`tip-box${open ? " is-open" : ""}`}>{tip}</span>
    </span>
  );
}
