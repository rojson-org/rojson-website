"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LANGUAGE_PAGES } from "../content/pages.mjs";
import { isStill } from "../lib/motion.mjs";
import { barePath } from "../lib/paths.mjs";
import LanguageSwitcher from "./LanguageSwitcher";
import { useLocale } from "./Locale";

const PARENT = Object.fromEntries(LANGUAGE_PAGES.map((x) => [`/${x}`, "/languages"]));

export default function Menu({ switcher }) {
  const { ui, path } = useLocale();
  const nav = useRef(null), marker = useRef(null);
  const page = barePath(usePathname()), current = PARENT[page] ?? page;
  const [open, setOpen] = useState(false);

  const { contextSafe } = useGSAP(() => { rest(true); }, { scope: nav, dependencies: [current] });
  const mark = contextSafe((link, instant) => {
    const box = link ? { x: link.offsetLeft, width: link.offsetWidth, opacity: 1 } : { opacity: 0 };
    const hidden = Number(gsap.getProperty(marker.current, "opacity")) === 0;
    gsap.to(marker.current, { ...box, duration: instant || hidden || isStill() ? 0 : 0.35, ease: "power3.out", overwrite: true });
    for (const a of nav.current.querySelectorAll(".menu-link")) a.toggleAttribute("data-marked", a === link);
  });
  function rest(instant) { mark(nav.current.querySelector(".menu-link[aria-current]"), instant); }

  useGSAP(() => {
    if (open && !isStill()) gsap.from(".menu-link, .menu-end > *", { yPercent: 60, opacity: 0, duration: 0.5, ease: "power4.out", stagger: 0.045, clearProps: "all" });
  }, { scope: nav, dependencies: [open] });

  useEffect(() => { setOpen(false); }, [page]);
  useEffect(() => {
    document.documentElement.toggleAttribute("data-menu", open);
    if (!open) return;
    const close = (event) => { if (event.key === "Escape") setOpen(false); };
    addEventListener("keydown", close);
    return () => { removeEventListener("keydown", close); document.documentElement.removeAttribute("data-menu"); };
  }, [open]);

  const { "/": home, "/quickstart": quickstart, ...pages } = ui.menu;
  return (
    <>
      <button type="button" className="menu-button" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>{open ? ui.closeMenu : ui.openMenu}</button>
      <nav id="menu" ref={nav} aria-label={ui.mainMenu} data-open={open || undefined} onPointerLeave={() => rest()}>
        <i className="menu-marker" ref={marker} aria-hidden="true" />
        {Object.entries(pages).map(([href, label]) => (
          <Link key={href} className="menu-link" href={path(href)} aria-current={current === href ? "page" : undefined}
            onPointerEnter={(e) => mark(e.currentTarget)} onFocus={(e) => mark(e.currentTarget)} onBlur={() => rest()}>{label}</Link>
        ))}
        <div className="menu-end">
          {switcher && <LanguageSwitcher />}
          <Link className="menu-start" href={path("/quickstart")} aria-current={current === "/quickstart" ? "page" : undefined}>{quickstart}</Link>
        </div>
      </nav>
    </>
  );
}
