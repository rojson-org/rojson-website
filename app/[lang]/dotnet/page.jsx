import Code from "../../../components/Code";
import DocPage from "../../../components/DocPage";
import Paragraph from "../../../components/Paragraph";
import Table from "../../../components/Table";
import { DOTNET } from "../../../content/snippets.mjs";
import { pageMetadata, pageTexts } from "../../../lib/i18n.mjs";

export const generateMetadata = pageMetadata("dotnet", "/dotnet");

export default async function DotNet({ params }) {
  const { lang, t } = await pageTexts(params, "dotnet"), s = t.sections;
  return (
    <DocPage lang={lang} page="dotnet" t={t} sections={{
      install: <Code>{DOTNET.install}</Code>,
      usage: (
        <>
          <Code>{DOTNET.usage}</Code>
          <h3>{s.usage.untyped}</h3>
          <Code>{DOTNET.untyped}</Code>
        </>
      ),
      network: <Code>{DOTNET.http}</Code>,
      options: <Table {...s.options.table} />,
      streaming: <Code>{DOTNET.stream}</Code>,
      types: (
        <>
          <Table {...s.types.table} />
          <Paragraph>{s.types.attributes}</Paragraph>
        </>
      ),
      errors: <Paragraph>{s.errors.text}</Paragraph>,
    }} />
  );
}
