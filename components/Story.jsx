"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useRef } from "react";
import { useStill } from "../lib/motion.mjs";
import { playScenes } from "../lib/scenes.mjs";
import { useLocale } from "./Locale";
import RichText from "./RichText";
import SiteLink from "./SiteLink";
import StepPicture from "./StepPicture";

gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText);

const RESTS = [0, 2.2, 5, 7.1, 8.9, 11.7];
const FIRST = 0.06, SCENE = 0.65;

const START = { intro: 0, names: 0, columns: 0, rules: 0, focus: 0, pack: 0, side: 0, shift: 0, flat: 0, lens: 1, still: false };

/** Japanese and Chinese do not put spaces between words, so SplitText needs a mark at each word to break the lines. */
function wordsWithoutSpaces(tag) {
  if (!/^(ja|zh)/.test(tag)) return {};
  const mark = "\u200d", words = new Intl.Segmenter(tag, { granularity: "word" });
  return { wordDelimiter: mark, prepareText: (text) => Array.from(words.segment(text), (x) => x.segment).join(mark).replace(/\u200d(?=[\p{P}\p{Script=Hiragana}])/gu, "") };
}

function hasWebGL() {
  try { return Boolean(document.createElement("canvas").getContext("webgl2")); } catch { return false; }
}

/** The opening of the site: scrolling turns the same records from JSON into ROJSON. */
export default function Story({ t, sizes, written }) {
  const { tag } = useLocale();
  const root = useRef(null), canvas = useRef(null), target = useRef(null), count = useRef(null), still = useStill();

  useGSAP((context, contextSafe) => {
    if (still === null || !hasWebGL()) return;
    const state = { ...START };
    let dispose, stop, stopped = false;
    const accent = getComputedStyle(root.current).getPropertyValue("--accent").trim();
    if (still) Object.assign(state, { intro: 1, still: true, lens: 0 });
    import("../lib/data-wall.mjs")
      .then(({ createDataWall }) => createDataWall(canvas.current, { state, target: target.current, accent }))
      .then(contextSafe((created) => {
        if (stopped) return created();
        dispose = created;
        root.current.dataset.ready = "";
        if (!still) gsap.to(state, { intro: 1, duration: 2.2, ease: "power2.out" });
      }))
      .catch(() => {});
    SplitText.create(".story-hero h1", {
      type: "lines", linesClass: "line", autoSplit: true, ...wordsWithoutSpaces(tag),
      onSplit: ({ lines }) => (still ? undefined : gsap.from(lines, { clipPath: "inset(0 100% 0 0)", x: -40, duration: 0.8, ease: "power4.out", stagger: 0.09 })),
    });
    if (!still) {
      root.current.dataset.live = "";
      gsap.from(".story-hero > :not(h1)", { y: 30, opacity: 0, duration: 0.7, ease: "power3.out", stagger: 0.1, delay: 0.45 });

      const names = { count: written.json }, steps = gsap.utils.toArray(".story-steps > li");
      const line = gsap.timeline({ paused: true, defaults: { ease: "power2.inOut" } });
      const enter = (i, at) => line.fromTo(steps[i], { autoAlpha: 0, y: 70 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: "power3.out" }, at);
      const leave = (i, at) => line.to(steps[i], { autoAlpha: 0, y: -50, duration: 0.35, ease: "power2.in" }, at);
      line.to(".story-hero", { autoAlpha: 0, y: -140, duration: 0.8, ease: "power2.in" }, 0)
        .to(state, { flat: 1, lens: 0, duration: 1.5 }, 0.1)
        .to(state, { names: 1, duration: 0.8 }, 0.6)
        .fromTo(".story-count", { autoAlpha: 0, y: 60 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: "power3.out" }, 0.9);
      enter(0, 1); leave(0, 2.3);
      line.to(state, { side: 1, shift: -1, duration: 1.7 }, 2.4)
        .to(state, { columns: 1, duration: 2.3, ease: "none" }, 2.4)
        .to(names, { count: written.rojson, duration: 1.6, ease: "power1.inOut", onUpdate: () => { count.current.textContent = Math.round(names.count).toLocaleString(tag); } }, 2.8);
      enter(1, 3.6); leave(1, 5.2);
      line.to(state, { shift: 1, duration: 1.1 }, 5.1);
      line.to(state, { rules: 1, duration: 1.4, ease: "none" }, 5.4);
      enter(2, 5.5); leave(2, 7.4);
      line.to(state, { shift: -1, duration: 1.1 }, 7.2);
      line.to(state, { focus: 1, duration: 0.6 }, 7.5);
      enter(3, 7.6); leave(3, 9);
      line.to(".story-count", { autoAlpha: 0, y: -40, duration: 0.4 }, 9)
        .to(state, { focus: 0, duration: 0.3 }, 9)
        .to(state, { shift: 0, duration: 1.3 }, 9.1)
        .to(state, { pack: 1, duration: 1.3, ease: "none" }, 9.1)
        .fromTo(".square.rojson", { scale: 0 }, { scale: 1, duration: 0.6, ease: "back.out(1.6)" }, 9.85)
        .fromTo(".square.zlib", { clipPath: "inset(100% 100% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.6 }, 10.35)
        .fromTo(".square.json", { clipPath: "inset(100% 100% 0% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.9 }, 10.7);
      enter(4, 9.7);
      [[2.5, 1], [5.1, 0], [7.2, 1]].forEach(([at, side]) => line.to(".story-count", { "--side": side, duration: 1 }, at));
      line.fromTo(".story-trail", { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5 }, 2.6);
      gsap.utils.toArray(".story-trail b").forEach((stop, i) => {
        const at = [1, 3.4, 5.9, 8, 9.9][i];
        if (i) line.to(".story-trail i", { scaleY: i / 4, duration: 0.8 }, at - 0.8);
        line.to(stop, { backgroundColor: accent, scale: 1.5, duration: 0.25, ease: "back.out(3)" }, at);
      });
      stop = playScenes(root.current, line, { rests: RESTS, speed: 1.8, sceneAt: (screens) => (screens < FIRST ? 0 : 1 + Math.floor((screens - FIRST) / SCENE)) });
    }
    const story = root.current;
    return () => { stopped = true; stop?.(); dispose?.(); delete story.dataset.live; delete story.dataset.ready; };
  }, { scope: root, dependencies: [still], revertOnUpdate: true });

  return (
    <section className="story" ref={root}>
      <div className="story-stage">
        <canvas ref={canvas} aria-hidden="true" />
        <div className="story-hero">
          <h1>{t.heading}</h1>
          <p className="intro"><RichText>{t.intro}</RichText></p>
          <p className="actions">{t.actions.map(([label, href]) => <SiteLink key={href} href={href}>{label}</SiteLink>)}</p>
        </div>
        <div className="story-count" aria-hidden="true"><p><b ref={count}>{written.json.toLocaleString(tag)}</b><span>{t.story.names}</span></p></div>
        <div className="story-trail" aria-hidden="true"><i />{t.story.steps.map(({ title }) => <b key={title} />)}</div>
        <ol className="story-steps">
          {t.story.steps.map(({ title, text }, i) => <li key={title}><div><h2>{title}</h2><p><RichText>{text}</RichText></p></div><StepPicture step={i} /></li>)}
        </ol>
        <div className="squares">
          {sizes.map(({ id, label, value, side }) => (
            <p key={id} className={`square ${id}`} ref={id === "rojson" ? target : undefined} style={{ "--side": side }}><b>{label}</b><span>{value}</span></p>
          ))}
        </div>
      </div>
    </section>
  );
}
