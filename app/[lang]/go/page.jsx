import Code from "../../../components/Code";
import DocPage from "../../../components/DocPage";
import Paragraph from "../../../components/Paragraph";
import Table from "../../../components/Table";
import { GO } from "../../../content/snippets.mjs";
import { pageMetadata, pageTexts } from "../../../lib/i18n.mjs";

export const generateMetadata = pageMetadata("go", "/go");

export default async function Go({ params }) {
  const { lang, t } = await pageTexts(params, "go"), s = t.sections;
  return (
    <DocPage lang={lang} page="go" t={t} sections={{
      install: <Code>{GO.install}</Code>,
      usage: (
        <>
          <Code>{GO.usage}</Code>
          <Paragraph>{s.usage.tags}</Paragraph>
          <h3>{s.usage.untyped}</h3>
          <Code>{GO.untyped}</Code>
        </>
      ),
      options: (
        <>
          <Table {...s.options.table} />
          <Paragraph>{s.options.limits}</Paragraph>
        </>
      ),
      streaming: <Code>{GO.stream}</Code>,
      types: <Table {...s.types.table} />,
      errors: (
        <>
          <Paragraph>{s.errors.text}</Paragraph>
          <Paragraph>{s.errors.quickstart}</Paragraph>
        </>
      ),
    }} />
  );
}
