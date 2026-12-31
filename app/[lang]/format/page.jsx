import { readFileSync } from "node:fs";
import { join } from "node:path";
import Contents from "../../../components/Contents";
import Diagram from "../../../components/Diagram";
import Markdown, { specSections } from "../../../components/Markdown";
import Paragraph from "../../../components/Paragraph";
import StructuredData from "../../../components/StructuredData";
import { DEFAULT_LOCALE } from "../../../content/locales.mjs";
import { pageMetadata, pageTexts } from "../../../lib/i18n.mjs";

export const generateMetadata = pageMetadata("format", "/format");

const KINDS = {
  file: [, , "optional"],
  column: [, "optional"],
  objects: [, "note", , "key", , "optional", "optional"],
  object: ["note", "key", , , "note"],
  deflatedText: [, "note"],
  stream: [, "note"],
};

function specification(lang) {
  const read = (code) => readFileSync(join(process.cwd(), "content", `spec.${code}.md`), "utf8");
  try {
    return read(lang);
  } catch {
    return read(DEFAULT_LOCALE.code);
  }
}

export default async function Format({ params }) {
  const { lang, t } = await pageTexts(params, "format"), spec = specification(lang);
  return (
    <>
      <StructuredData lang={lang} page="format" t={t} />
      <section>
        <h1>{t.heading}</h1>
        <Paragraph className="intro">{t.intro}</Paragraph>
      </section>
      <Contents items={[["diagrams", t.diagrams.title], ["grammar", t.grammar.title], ...specSections(spec)]} />
      <section>
        <h2 id="diagrams">{t.diagrams.title}</h2>
        <Paragraph>{t.diagrams.text}</Paragraph>
        {t.diagrams.items.map(({ id, title, text, blocks }) => (
          <div key={id}>
            {title && <h3>{title}</h3>}
            {text && <Paragraph>{text}</Paragraph>}
            <Diagram blocks={blocks} kinds={KINDS[id]} />
          </div>
        ))}
      </section>
      <section>
        <h2 id="grammar">{t.grammar.title}</h2>
        <Paragraph>{t.grammar.text}</Paragraph>
        <div className="columns">
          {t.grammar.columns.map((lines) => <pre key={lines[0]} tabIndex={0}><code>{lines.join("\n")}</code></pre>)}
        </div>
      </section>
      <section className="prose"><Markdown>{spec}</Markdown></section>
    </>
  );
}
