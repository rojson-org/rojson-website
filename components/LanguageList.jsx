"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useRef, useState } from "react";
import { CPP, DART, DOTNET, GO, JAVA, JAVASCRIPT, PHP, PYTHON, RUBY, SWIFT } from "../content/snippets.mjs";
import { fill } from "../lib/messages.mjs";
import { isStill } from "../lib/motion.mjs";
import Editor from "./Editor";
import { useLocale } from "./Locale";
import SiteLink from "./SiteLink";

gsap.registerPlugin(useGSAP);

const LANGUAGES = [
  { name: "PHP", page: "/php", title: "orders.php", code: PHP.start, setup: ["Terminal", PHP.install] },
  { name: "Python", page: "/python", title: "orders.py", code: PYTHON.start, setup: ["Terminal", PYTHON.install] },
  { name: "Node.js", page: "/javascript", title: "orders.js", code: JAVASCRIPT.start, setup: ["Terminal", JAVASCRIPT.install] },
  { name: "Java", page: "/java", title: "Orders.java", code: JAVA.start, setup: ["build.gradle", JAVA.gradle] },
  { name: "C#", page: "/dotnet", title: "Orders.cs", code: DOTNET.start, setup: ["Terminal", DOTNET.install] },
  { name: "Go", page: "/go", title: "orders.go", code: GO.start, setup: ["Terminal", GO.install] },
  { name: "Ruby", page: "/ruby", title: "orders.rb", code: RUBY.start, setup: ["Terminal", RUBY.install] },
  { name: "Dart", page: "/dart", title: "orders.dart", code: DART.start, setup: ["Terminal", DART.install] },
  { name: "Swift", page: "/swift", title: "Orders.swift", code: SWIFT.start, setup: ["Package.swift", SWIFT.install.split("\n")[1].trim().replace(", from", ",\n    from")] },
  { name: "C++", page: "/cpp", title: "orders.cpp", code: CPP.start, setup: ["Terminal", CPP.vcpkg] },
];

/** The languages in large type. The selected one shows its code. */
export default function LanguageList({ reference }) {
  const { ui } = useLocale();
  const root = useRef(null), shown = useRef(0);
  const [selected, select] = useState(0);
  const { name, page, ...example } = LANGUAGES[selected];
  useGSAP(() => {
    if (shown.current === selected || isStill()) return;
    shown.current = selected;
    gsap.from(".editor-line > span, .editor-setup code", { x: 36, opacity: 0, duration: 0.4, ease: "power3.out", stagger: 0.035, clearProps: "all" });
    gsap.from(".editor-bar b", { yPercent: 100, duration: 0.35, ease: "power3.out", clearProps: "all" });
  }, { scope: root, dependencies: [selected] });
  return (
    <div className="language-list" ref={root}>
      <div role="group" aria-label={ui.programmingLanguage}>
        {LANGUAGES.map(({ name: x }, i) => <button key={x} type="button" aria-pressed={i === selected} onClick={() => select(i)}>{x}</button>)}
      </div>
      <div className="language-code">
        <Editor files={[example]}><b>{name}</b><SiteLink href={page}>{fill(reference, { language: name })}</SiteLink></Editor>
      </div>
    </div>
  );
}
