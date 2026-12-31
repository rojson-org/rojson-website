import Code from "../../../components/Code";
import DocPage from "../../../components/DocPage";
import Paragraph from "../../../components/Paragraph";
import Table from "../../../components/Table";
import { RUBY } from "../../../content/snippets.mjs";
import { pageMetadata, pageTexts } from "../../../lib/i18n.mjs";

export const generateMetadata = pageMetadata("ruby", "/ruby");

export default async function Ruby({ params }) {
  const { lang, t } = await pageTexts(params, "ruby"), s = t.sections;
  return (
    <DocPage lang={lang} page="ruby" t={t} sections={{
      install: (
        <>
          <Code>{RUBY.install}</Code>
          <Code>{RUBY.gem}</Code>
        </>
      ),
      usage: (
        <>
          <Code>{RUBY.usage}</Code>
          <h3>{s.usage.files}</h3>
          <Code>{RUBY.files}</Code>
        </>
      ),
      options: (
        <>
          <Table {...s.options.table} />
          <Paragraph>{s.options.limits}</Paragraph>
        </>
      ),
      streaming: <Code>{RUBY.stream}</Code>,
      types: (
        <>
          <Table {...s.types.table} />
          <Paragraph>{s.types.frozen}</Paragraph>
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
