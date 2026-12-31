import BulletList from "../../../components/BulletList";
import Code from "../../../components/Code";
import DocPage from "../../../components/DocPage";
import Paragraph from "../../../components/Paragraph";
import Table from "../../../components/Table";
import { PYTHON } from "../../../content/snippets.mjs";
import { pageMetadata, pageTexts } from "../../../lib/i18n.mjs";

export const generateMetadata = pageMetadata("python", "/python");

export default async function Python({ params }) {
  const { lang, t } = await pageTexts(params, "python"), s = t.sections;
  return (
    <DocPage lang={lang} page="python" t={t} sections={{
      install: (
        <>
          <Paragraph>{s.install.versions}</Paragraph>
          <Code>{PYTHON.install}</Code>
          <Paragraph>{s.install.wheels}</Paragraph>
        </>
      ),
      usage: (
        <>
          <Code>{PYTHON.usage}</Code>
          <h3>{s.usage.fields}</h3>
          <Paragraph>{s.usage.fieldsText}</Paragraph>
          <Code>{PYTHON.fields}</Code>
          <h3>{s.usage.columns}</h3>
          <Paragraph>{s.usage.columnsText}</Paragraph>
          <Code>{PYTHON.columns}</Code>
          <h3>{s.usage.files}</h3>
          <Code>{PYTHON.files}</Code>
        </>
      ),
      functions: (
        <>
          <Table {...s.functions.table} />
          <Paragraph>{s.functions.examples}</Paragraph>
        </>
      ),
      types: (
        <>
          <Table {...s.types.table} />
          <Paragraph>{s.types.typed}</Paragraph>
          <Paragraph>{s.types.others}</Paragraph>
          <Code>{PYTHON.defaultOption}</Code>
          <Code>{PYTHON.encoderClass}</Code>
        </>
      ),
      errors: (
        <>
          <BulletList items={s.errors.items} />
          <Paragraph>{s.errors.limits}</Paragraph>
        </>
      ),
      cli: (
        <>
          <Code>{PYTHON.terminal}</Code>
          <Paragraph>{s.cli.convert}</Paragraph>
        </>
      ),
      build: (
        <>
          <Paragraph>{s.build.text}</Paragraph>
          <Code>{PYTHON.build}</Code>
        </>
      ),
    }} />
  );
}
