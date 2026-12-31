"use client";
import { useId, useRef, useState } from "react";
import { CodeLines, useCopy } from "./Code";
import { useLocale } from "./Locale";

function CopyButton({ text }) {
  const { ui } = useLocale();
  const [state, copy] = useCopy(text);
  return <button type="button" className="editor-copy" onClick={() => copy()}>{ui[state]}</button>;
}

/**
 * Files in the shape of an editor window, one tab for each `{ title, kind, code, setup }`. `setup` is the command shown below the file.
 * When the files change, the window stays on the file with the same title, or on the first one of the same kind.
 */
export default function Editor({ files, label, children }) {
  const id = useId(), box = useRef(null), tabs = useRef(null);
  const [chosen, choose] = useState({});
  const current = files.find((x) => x.title === chosen.title) ?? files.find((x) => x.kind && x.kind === chosen.kind) ?? files[0];
  const { title, code, setup } = current, [place, command] = setup ?? [];

  function open(file) {
    choose(file);
    const hidden = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) - 24;
    if (box.current.getBoundingClientRect().top < hidden) box.current.scrollIntoView({ behavior: "instant" });
  }

  function move(event) {
    const at = files.indexOf(current), last = files.length - 1;
    const next = { ArrowRight: at === last ? 0 : at + 1, ArrowLeft: at === 0 ? last : at - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    open(files[next]);
    tabs.current.children[next].focus({ preventScroll: true });
  }

  const name = (file) => <>{file.kind && <small>{file.kind}</small>}{file.title}</>;
  return (
    <div className="editor-window" ref={box}>
      <div className="editor-bar">
        {files.length === 1 ? <b>{name(current)}</b> : (
          <div className="editor-tabs" role="tablist" aria-label={label} ref={tabs} onKeyDown={move}>
            {files.map((file, i) => (
              <button key={file.title} type="button" role="tab" id={`${id}${i}`} aria-controls={id} aria-selected={file === current}
                tabIndex={file === current ? 0 : -1} onClick={() => open(file)}>{name(file)}</button>
            ))}
          </div>
        )}
        <CopyButton key={title} text={code} />
      </div>
      <div id={id} {...(files.length > 1 && { role: "tabpanel", "aria-labelledby": `${id}${files.indexOf(current)}` })}>
        <pre className={code.split("\n").length > 3 ? "editor-code" : "editor-code unnumbered"}><code><CodeLines>{code}</CodeLines></code></pre>
        {command && (
          <>
            <div className="editor-bar"><b>{place}</b><CopyButton text={command} /></div>
            <pre className="editor-setup" data-prompt={place === "Terminal" || undefined}><code>{command}</code></pre>
          </>
        )}
      </div>
      {children && <p className="editor-status">{children}</p>}
    </div>
  );
}
