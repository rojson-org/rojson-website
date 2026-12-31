import Code from "../../../components/Code";
import DocPage from "../../../components/DocPage";
import Paragraph from "../../../components/Paragraph";
import Table from "../../../components/Table";
import { DART } from "../../../content/snippets.mjs";
import { pageMetadata, pageTexts } from "../../../lib/i18n.mjs";

export const generateMetadata = pageMetadata("dart", "/dart");

export default async function Dart({ params }) {
  const { lang, t } = await pageTexts(params, "dart"), s = t.sections;
  return (
    <DocPage lang={lang} page="dart" t={t} sections={{
      install: (
        <>
          <Code>{DART.flutter}</Code>
          <Code>{DART.install}</Code>
        </>
      ),
      usage: (
        <>
          <Code>{DART.usage}</Code>
          <Paragraph>{s.usage.classes}</Paragraph>
          <h3>{s.usage.untyped}</h3>
          <Code>{DART.untyped}</Code>
        </>
      ),
      options: (
        <>
          <Table {...s.options.table} />
          <Paragraph>{s.options.limits}</Paragraph>
        </>
      ),
      streaming: <Code>{DART.stream}</Code>,
      types: (
        <>
          <Table {...s.types.table} />
          <Paragraph>{s.types.web}</Paragraph>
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
