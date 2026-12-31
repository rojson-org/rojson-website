"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { fill } from "../lib/messages.mjs";
import Code from "./Code";
import Editor from "./Editor";
import { useLocale } from "./Locale";
import Package from "./Package";
import Paragraph from "./Paragraph";
import Sidebar from "./Sidebar";

/** The steps in the selected programming language. The language comes from the anchor, and changing it keeps the section in view. */
export default function Quickstart({ t, languages, test }) {
  const { ui } = useLocale(), s = t.sections;
  const [id, setId] = useState(languages[0].id);
  const section = useRef(null);
  const language = languages.find((x) => x.id === id);

  useEffect(() => {
    const follow = () => {
      const anchor = location.hash.slice(1);
      if (languages.some((x) => x.id === anchor)) setId(anchor);
    };
    follow();
    addEventListener("hashchange", follow);
    return () => removeEventListener("hashchange", follow);
  }, [languages]);

  useLayoutEffect(() => {
    if (section.current) document.getElementById(section.current)?.scrollIntoView();
    section.current = null;
  }, [id]);

  function select(next) {
    const passed = [...document.querySelectorAll(".prose h2")].filter((x) => x.getBoundingClientRect().top < innerHeight * 0.3);
    section.current = passed.at(-1)?.id ?? null;
    setId(next);
  }

  const files = (list = [], extra) => list.map(([title, code, setup]) => ({ title, code, setup, ...extra }));
  const code = [...files(language.server, { kind: s.server.title }), ...files(language.client, { kind: s.client.title })];
  const codeTitle = language.server ? s.code.title : s.client.title;
  return (
    <>
      <Sidebar items={languages.map((x) => [x.id, x.name])} current={id} onSelect={select} label={ui.programmingLanguage} />
      <section className="prose">
        <h2 id="install">{fill(s.install.title, { language: language.name })}</h2>
        <p>{s.install.package} <Package id={language.package ?? id} />.</p>
        <Editor files={files(language.install)} label={fill(s.install.title, { language: language.name })} />

        <h2 id="code">{codeTitle}</h2>
        {language.server && <Paragraph>{`**${s.server.title}:** ${s.server.text} ${t.frameworks[id]}`}</Paragraph>}
        <Paragraph>{language.server ? `**${s.client.title}:** ${s.client.text}` : s.client.text}</Paragraph>
        <Editor files={code} label={codeTitle} />

        <h2 id="docker">{s.docker.title}</h2>
        <Editor files={files(language.docker)} label={s.docker.title} />

        <h2 id="test">{s.test.title}</h2>
        <Paragraph>{s.test.text}</Paragraph>
        <Code>{test}</Code>
        <Paragraph>{fill(s.test.reference, { page: language.page, language: language.name })}</Paragraph>
      </section>
    </>
  );
}
