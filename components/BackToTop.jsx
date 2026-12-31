"use client";
import { useEffect, useState } from "react";
import { isStill } from "../lib/motion.mjs";
import { useLocale } from "./Locale";

/** Appears after the first screen and goes back to the top of the page. */
export default function BackToTop() {
  const { ui } = useLocale(), [shown, show] = useState(false);

  useEffect(() => {
    const follow = () => show(scrollY > innerHeight);
    follow();
    addEventListener("scroll", follow, { passive: true });
    return () => removeEventListener("scroll", follow);
  }, []);

  function climb() {
    scrollTo({ top: 0, behavior: isStill() ? "instant" : "smooth" });
    document.querySelector("header a").focus({ preventScroll: true });
  }

  return (
    <button type="button" className="back-to-top" aria-label={ui.backToTop} title={ui.backToTop} data-shown={shown || undefined} onClick={climb}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21V5M4.5 12.5 12 5l7.5 7.5" /></svg>
    </button>
  );
}
