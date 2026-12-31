import Code from "../../../components/Code";
import DocPage from "../../../components/DocPage";
import Paragraph from "../../../components/Paragraph";
import BulletList from "../../../components/BulletList";
import Table from "../../../components/Table";
import { PHP } from "../../../content/snippets.mjs";
import { PIE } from "../../../content/links.mjs";
import { fill } from "../../../lib/messages.mjs";
import { pageMetadata, pageTexts } from "../../../lib/i18n.mjs";

export const generateMetadata = pageMetadata("php", "/php");

export default async function Php({ params }) {
  const { lang, t } = await pageTexts(params, "php"), s = t.sections;
  return (
    <DocPage lang={lang} page="php" t={t} sections={{
      install: (
        <>
          <Paragraph>{s.install.composer}</Paragraph>
          <Code>{PHP.install}</Code>
        </>
      ),
      extension: (
        <>
          <Paragraph>{s.extension.text}</Paragraph>
          <Paragraph>{fill(s.extension.pie, { pie: PIE })}</Paragraph>
          <Code>{PHP.pie}</Code>
          <Paragraph>{s.extension.image}</Paragraph>
          <Code>{PHP.image}</Code>
          <Paragraph>{s.extension.build}</Paragraph>
          <Code>{PHP.extension}</Code>
          <Paragraph>{s.extension.contents}</Paragraph>
        </>
      ),
      docker: (
        <>
          <Paragraph>{s.docker.text}</Paragraph>
          <Code>{PHP.docker}</Code>
        </>
      ),
      usage: (
        <>
          <Code>{PHP.usage}</Code>
          <h3>{s.usage.fields}</h3>
          <Code>{PHP.fields}</Code>
        </>
      ),
      network: (
        <>
          <h3>{s.network.respond}</h3>
          <Code>{PHP.respond}</Code>
          <h3>{s.network.receive}</h3>
          <Code>{PHP.receive}</Code>
          <h3>{s.network.laravel}</h3>
          <Paragraph>{s.network.models}</Paragraph>
          <Code>{PHP.laravel}</Code>
        </>
      ),
      images: (
        <>
          <Paragraph>{s.images.text}</Paragraph>
          <Code>{PHP.bytes}</Code>
        </>
      ),
      streaming: <Code>{PHP.stream}</Code>,
      functions: <Table {...s.functions.table} />,
      types: <Table {...s.types.table} />,
      errors: <BulletList items={s.errors.items} />,
    }} />
  );
}
