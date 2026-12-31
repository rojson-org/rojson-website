"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useRef } from "react";
import { useStill } from "../lib/motion.mjs";
import { playScenes } from "../lib/scenes.mjs";
import RichText from "./RichText";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

const SPACING = 1.25;

/** One measurement at a time, as large as the screen allows. */
export default function Figures({ title, more, items }) {
  const root = useRef(null), still = useStill();
  useGSAP(() => {
    if (still !== false) return;
    const section = root.current;
    section.dataset.live = "";
    const figures = gsap.utils.toArray(".figure");
    const line = gsap.timeline({ paused: true });
    figures.forEach((figure, i) => {
      const { chars } = SplitText.create(figure.querySelector("b"), { type: "chars", mask: "chars", aria: "none" });
      const text = figure.querySelector("p"), start = i * SPACING, end = start + SPACING - 0.35;
      if (i) {
        line.from(chars, { yPercent: 135, duration: 0.5, stagger: 0.07, ease: "power3.out" }, start);
        line.from(text, { autoAlpha: 0, y: 40, duration: 0.4, ease: "power3.out" }, start + 0.2);
      }
      if (i < figures.length - 1) {
        line.to(chars, { yPercent: -135, duration: 0.4, stagger: 0.05, ease: "power3.in" }, end);
        line.to(text, { autoAlpha: 0, y: -40, duration: 0.3, ease: "power2.in" }, end);
      }
    });
    const rests = figures.map((_, i) => (i ? (i + 1) * SPACING - 0.35 : 0));
    const stop = playScenes(section, line, { rests, speed: 1, sceneAt: (_, progress) => Math.round(progress * (figures.length - 1)) });
    return () => { stop(); delete section.dataset.live; };
  }, { scope: root, dependencies: [still], revertOnUpdate: true });
  return (
    <section className="figures" ref={root}>
      <div className="figures-stage">
        <h2>{title}</h2>
        <div className="figures-list">
          {items.map(({ id, value, text }) => <div key={id} className="figure"><b>{value}</b><p>{text}</p></div>)}
        </div>
        <p className="figures-more"><RichText>{more}</RichText></p>
      </div>
    </section>
  );
}
