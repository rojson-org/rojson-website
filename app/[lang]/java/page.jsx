import Code from "../../../components/Code";
import DocPage from "../../../components/DocPage";
import Paragraph from "../../../components/Paragraph";
import Table from "../../../components/Table";
import { JAVA } from "../../../content/snippets.mjs";
import { pageMetadata, pageTexts } from "../../../lib/i18n.mjs";

export const generateMetadata = pageMetadata("java", "/java");

export default async function Java({ params }) {
  const { lang, t } = await pageTexts(params, "java"), s = t.sections;
  return (
    <DocPage lang={lang} page="java" t={t} sections={{
      install: (
        <>
          <Paragraph>{s.install.maven}</Paragraph>
          <Code>{JAVA.install}</Code>
          <Paragraph>{s.install.gradle}</Paragraph>
          <Code>{JAVA.gradle}</Code>
        </>
      ),
      usage: (
        <>
          <Code>{JAVA.usage}</Code>
          <h3>{s.usage.untyped}</h3>
          <Code>{JAVA.untyped}</Code>
        </>
      ),
      options: (
        <>
          <Code>{JAVA.options}</Code>
          <Paragraph>{s.options.limits}</Paragraph>
        </>
      ),
      streaming: <Code>{JAVA.stream}</Code>,
      types: (
        <>
          <Table {...s.types.table} />
          <Paragraph>{s.types.missing}</Paragraph>
          <Paragraph>{s.types.decimals}</Paragraph>
        </>
      ),
      errors: <Paragraph>{s.errors.text}</Paragraph>,
    }} />
  );
}
