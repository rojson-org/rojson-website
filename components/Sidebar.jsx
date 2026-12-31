"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import { isStill } from "../lib/motion.mjs";

gsap.registerPlugin(useGSAP);

/** The parts of a page, beside the text. On narrow screens it is a bar with the current part, which opens the list. */
export default function Sidebar({ items, current, onSelect, label }) {
  const root = useRef(null), placed = useRef(false);
  const [open, setOpen] = useState(false);

  useGSAP(() => {
    const link = root.current.querySelector("[aria-current]"), list = link.parentElement, frame = list.parentElement;
    const place = (animated) => gsap.to(".contents-marker", { y: link.offsetTop, height: link.offsetHeight, duration: animated ? 0.35 : 0, ease: "power3.out", overwrite: true });
    place(placed.current && !isStill());
    placed.current = true;
    frame.scrollTo({ top: link.offsetTop - frame.clientHeight / 2 });
    const observer = new ResizeObserver(() => place(false));
    observer.observe(list);
    return () => observer.disconnect();
  }, { scope: root, dependencies: [current] });

  useEffect(() => {
    if (!open) return;
    const leave = (event) => { if (event.key === "Escape" || (event.type === "pointerdown" && !root.current.contains(event.target))) setOpen(false); };
    addEventListener("keydown", leave);
    addEventListener("pointerdown", leave);
    return () => { removeEventListener("keydown", leave); removeEventListener("pointerdown", leave); };
  }, [open]);

  return (
    <nav className="contents" aria-label={label} ref={root} data-open={open || undefined}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{items.find(([id]) => id === current)[1]}</button>
      <div>
        <div className="contents-list">
          <i className="contents-marker" aria-hidden="true" />
          {items.map(([id, name]) => (
            <a key={id} href={`#${id}`} aria-current={id === current ? "true" : undefined} onClick={() => { setOpen(false); onSelect(id); }}>{name}</a>
          ))}
        </div>
      </div>
    </nav>
  );
}
