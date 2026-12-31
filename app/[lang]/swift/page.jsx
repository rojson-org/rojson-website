import Code from "../../../components/Code";
import DocPage from "../../../components/DocPage";
import Paragraph from "../../../components/Paragraph";
import Table from "../../../components/Table";
import { SWIFT } from "../../../content/snippets.mjs";
import { pageMetadata, pageTexts } from "../../../lib/i18n.mjs";

export const generateMetadata = pageMetadata("swift", "/swift");

export default async function Swift({ params }) {
  const { lang, t } = await pageTexts(params, "swift"), s = t.sections;
  return (
    <DocPage lang={lang} page="swift" t={t} sections={{
      install: (
        <>
          <Code>{SWIFT.install}</Code>
          <Paragraph>{s.install.linux}</Paragraph>
        </>
      ),
      usage: (
        <>
          <Code>{SWIFT.usage}</Code>
          <h3>{s.usage.untyped}</h3>
          <Code>{SWIFT.untyped}</Code>
        </>
      ),
      options: (
        <>
          <Table {...s.options.table} />
          <Paragraph>{s.options.limits}</Paragraph>
        </>
      ),
      streaming: (
        <>
          <Code>{SWIFT.stream}</Code>
          <Paragraph>{s.streaming.network}</Paragraph>
        </>
      ),
      types: (
        <>
          <Table {...s.types.table} />
          <Paragraph>{s.types.codable}</Paragraph>
        </>
      ),
      errors: (
        <>
          <Paragraph>{s.errors.text}</Paragraph>
          <Paragraph>{s.errors.quickstart}</Paragraph>
        </>
      ),
    }} />
  );
}
