"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { usePathname } from "next/navigation";
import { useStill } from "../lib/motion.mjs";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const GROUPS = [
  { items: "main > section > h2, .prose > div > h2", from: { y: 26, opacity: 0, duration: 0.6 } },
  { items: ".language-list button", from: { x: -70, opacity: 0, duration: 0.7, stagger: 0.05 } },
  { items: "main > section > table tbody tr, main > section > .scroll tbody tr", from: { y: 24, opacity: 0, duration: 0.5, stagger: 0.05 } },
  { items: ".comparison-band", from: { scaleY: 0, transformOrigin: "50% 0", duration: 1 } },
  { items: ".comparison tbody div", from: { x: -24, opacity: 0, duration: 0.5, stagger: 0.03 } },
  { items: ".diagram li", from: { x: -18, opacity: 0, duration: 0.45, stagger: 0.09 } },
  { items: ".bars i", from: { scaleX: 0, transformOrigin: "0 50%", duration: 0.7, stagger: 0.03 } },
];

/** Moves the parts of the page that start below the screen, once, when they come into view. */
export default function Motion() {
  const page = usePathname(), still = useStill();
  useGSAP(() => {
    if (still !== false) return;
    gsap.from("main > section > h1", { clipPath: "inset(-20% 100% -20% 0%)", x: -40, duration: 0.8, ease: "power4.out", clearProps: "all" });
    gsap.config({ nullTargetWarn: false });
    const below = (element) => element.getBoundingClientRect().top > innerHeight;
    for (const { items, from: { duration, stagger = 0, transformOrigin, ...start } } of GROUPS) {
      const elements = gsap.utils.toArray(items).filter(below);
      if (!elements.length) continue;
      gsap.set(elements, { ...start, transformOrigin });
      const end = Object.fromEntries(Object.keys(start).map((key) => [key, ["opacity", "scaleX", "scaleY"].includes(key) ? 1 : 0]));
      ScrollTrigger.batch(elements, {
        start: "top 88%", once: true,
        onEnter: (batch) => {
          const passed = batch.filter((element) => element.getBoundingClientRect().bottom < 0), shown = batch.filter((element) => !passed.includes(element));
          gsap.set(passed, { clearProps: "transform,opacity" });
          gsap.to(shown, { ...end, duration, stagger: { amount: Math.min(0.4, stagger * shown.length) }, ease: "power3.out", clearProps: "transform,opacity" });
        },
      });
    }
    gsap.from(".footer-mark path", {
      yPercent: 110, duration: 0.7, stagger: 0.05, ease: "power4.out",
      scrollTrigger: { trigger: ".footer-mark", start: "top 85%", once: true },
    });
  }, { dependencies: [page, still], revertOnUpdate: true });
  return null;
}
