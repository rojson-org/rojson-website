"use client";
import { useRef, useState } from "react";
import { highlight } from "../lib/highlight.mjs";
import { useLocale } from "./Locale";

/** Copies the text and says for a moment what happened. Without clipboard access, it selects the element instead. */
export function useCopy(text) {
  const [state, setState] = useState("copy");
  async function copy(element) {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      if (!element) return;
      getSelection().selectAllChildren(element);
      setState("selected");
    }
    setTimeout(() => setState("copy"), 1600);
  }
  return [state, copy];
}

/** Colored lines. Long ones continue below, so the block never scrolls sideways. */
export function CodeLines({ children }) {
  return children.split("\n").map((line, i) => (
    <span className="editor-line" key={i}><span>{highlight(line).map(({ text, kind }, j) => <span key={j} className={`code-${kind}`}>{text}</span>)}{"\n"}</span></span>
  ));
}

/** A block of code with a copy button. `title` is the file name, or what the command does. */
export default function Code({ title, children }) {
  const { ui } = useLocale();
  const pre = useRef(null), [state, copy] = useCopy(children);
  const button = <button type="button" className="editor-copy" onClick={() => copy(pre.current)}>{ui[state]}</button>;
  const lines = children.split("\n").length;
  return (
    <div className={`editor-window${title ? "" : " untitled"}`}>
      {title && <div className="editor-bar"><h3>{title}</h3>{button}</div>}
      <pre ref={pre} className={lines > 3 ? "editor-code" : "editor-code unnumbered"}><code><CodeLines>{children}</CodeLines></code></pre>
      {!title && button}
    </div>
  );
}
