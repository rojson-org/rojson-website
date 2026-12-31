"use client";
import { useEffect, useRef, useState } from "react";
import { useLocale } from "./Locale";
import Sidebar from "./Sidebar";

/** The sections of the page. The current one follows the scroll. */
export default function Contents({ items }) {
  const { ui } = useLocale();
  const clicked = useRef(null);
  const [current, setCurrent] = useState(items[0][0]);
  const ids = items.map(([id]) => id).join(" ");

  useEffect(() => {
    const follow = () => {
      if (clicked.current) return;
      const top = innerHeight * 0.3;
      const passed = ids.split(" ").filter((id) => document.getElementById(id)?.getBoundingClientRect().top <= top);
      setCurrent(passed.at(-1) ?? ids.split(" ")[0]);
    };
    const release = () => { clicked.current = null; };
    const gestures = ["wheel", "touchmove", "keydown"];
    follow();
    addEventListener("scroll", follow, { passive: true });
    for (const e of gestures) addEventListener(e, release, { passive: true });
    return () => {
      removeEventListener("scroll", follow);
      for (const e of gestures) removeEventListener(e, release);
    };
  }, [ids]);

  const select = (id) => {
    clicked.current = id;
    setCurrent(id);
  };
  return <Sidebar items={items} current={current} label={ui.onThisPage} onSelect={select} />;
}
