import Contents from "../../../components/Contents";
import Paragraph from "../../../components/Paragraph";
import SideBySide from "../../../components/SideBySide";
import StructuredData from "../../../components/StructuredData";
import Table from "../../../components/Table";
import { JAVASCRIPT, PYTHON } from "../../../content/snippets.mjs";
import { pageMetadata, pageTexts } from "../../../lib/i18n.mjs";

export const generateMetadata = pageMetadata("functions", "/functions");

const SNIPPETS = {
  hooks: "hooks", types: "types", bytes: "bytes", image: "image", blobs: "blobs",
  pointer: "pointer", diff: "diff", merge: "merge", streaming: "stream", schema: "schema",
};

export default async function Functions({ params }) {
  const { lang, t } = await pageTexts(params, "functions"), ids = Object.keys(SNIPPETS);
  return (
    <>
      <StructuredData lang={lang} page="functions" t={t} />
      <section>
        <h1>{t.heading}</h1>
        <Paragraph className="intro">{t.intro}</Paragraph>
      </section>
      <Contents items={[["comparison", t.comparison.title], ...ids.map((id) => [id, t.sections[id].title])]} />
      <section>
        <h2 id="comparison">{t.comparison.title}</h2>
        <Table {...t.comparison.table} />
        <Paragraph>{t.comparison.missing}</Paragraph>
      </section>
      <section className="prose">
        {ids.map((id) => (
          <div key={id}>
            <h2 id={id}>{t.sections[id].title}</h2>
            <Paragraph>{t.sections[id].text}</Paragraph>
            <SideBySide python={PYTHON[SNIPPETS[id]]} javascript={JAVASCRIPT[SNIPPETS[id]]} />
          </div>
        ))}
      </section>
    </>
  );
}
