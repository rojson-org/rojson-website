import BulletList from "../../../components/BulletList";
import Code from "../../../components/Code";
import DocPage from "../../../components/DocPage";
import Paragraph from "../../../components/Paragraph";
import Table from "../../../components/Table";
import { JAVASCRIPT } from "../../../content/snippets.mjs";
import { pageMetadata, pageTexts } from "../../../lib/i18n.mjs";

export const generateMetadata = pageMetadata("javascript", "/javascript");

export default async function JavaScript({ params }) {
  const { lang, t } = await pageTexts(params, "javascript"), s = t.sections;
  return (
    <DocPage lang={lang} page="javascript" t={t} sections={{
      install: (
        <>
          <Paragraph>{s.install.requirements}</Paragraph>
          <Code>{JAVASCRIPT.install}</Code>
          <Paragraph>{s.install.browser}</Paragraph>
          <Code>{JAVASCRIPT.browser}</Code>
          <Paragraph>{s.install.file}</Paragraph>
        </>
      ),
      usage: <Code>{JAVASCRIPT.start}</Code>,
      network: (
        <>
          <Paragraph>{s.network.compression}</Paragraph>
          <h3>{s.network.send}</h3>
          <Code>{JAVASCRIPT.send}</Code>
          <h3>{s.network.receive}</h3>
          <Code>{JAVASCRIPT.receive}</Code>
        </>
      ),
      functions: (
        <>
          <Table {...s.functions.table} />
          <Paragraph>{s.functions.examples}</Paragraph>
        </>
      ),
      types: <Table {...s.types.table} />,
      errors: <BulletList items={s.errors.items} />,
    }} />
  );
}
