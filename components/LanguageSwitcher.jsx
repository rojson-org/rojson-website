"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { LOCALES } from "../content/locales.mjs";
import { isStill } from "../lib/motion.mjs";
import { barePath, localePath } from "../lib/paths.mjs";
import { useLocale } from "./Locale";

gsap.registerPlugin(useGSAP);

/** A list that opens with the same page in every language. The anchor is added when the link is followed. */
export default function LanguageSwitcher() {
  const { lang, ui } = useLocale(), page = barePath(usePathname());
  const root = useRef(null);
  const { contextSafe } = useGSAP({ scope: root });

  const reveal = contextSafe(() => {
    if (root.current.open && !isStill()) gsap.from("li", { y: -10, opacity: 0, duration: 0.25, ease: "power3.out", stagger: 0.025, clearProps: "all" });
  });

  useEffect(() => {
    const box = root.current, close = () => { box.open = false; };
    const leave = (event) => { if (!box.contains(event.target)) close(); };
    const press = (event) => {
      if (!box.open) return;
      const links = [...box.querySelectorAll("a")], at = links.indexOf(document.activeElement);
      const target = { ArrowDown: links[(at + 1) % links.length], ArrowUp: links.at(at < 0 ? -1 : at - 1), Home: links[0], End: links.at(-1) }[event.key];
      if (event.key === "Escape") { event.stopPropagation(); close(); box.firstChild.focus(); }
      if (target) { event.preventDefault(); target.focus(); }
    };
    addEventListener("pointerdown", leave);
    addEventListener("focusin", leave);
    box.addEventListener("keydown", press);
    return () => { removeEventListener("pointerdown", leave); removeEventListener("focusin", leave); box.removeEventListener("keydown", press); };
  }, []);

  return (
    <details className="languages" ref={root} onToggle={reveal}>
      <summary aria-label={`${ui.language}: ${LOCALES.find((x) => x.code === lang).name}`}>{LOCALES.find((x) => x.code === lang).name}</summary>
      <ul>
        {LOCALES.map(({ code, name, tag }) => {
          const href = localePath(code, page);
          const keepAnchor = (e) => { e.currentTarget.href = href + location.hash; };
          return <li key={code}><a href={href} lang={tag} hrefLang={tag} aria-current={code === lang ? "true" : undefined} onClick={keepAnchor} onAuxClick={keepAnchor}>{name}</a></li>;
        })}
      </ul>
    </details>
  );
}
