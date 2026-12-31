import BulletList from "../../../components/BulletList";
import Code from "../../../components/Code";
import DocPage from "../../../components/DocPage";
import Package from "../../../components/Package";
import Paragraph from "../../../components/Paragraph";
import Table from "../../../components/Table";
import { RUST } from "../../../content/snippets.mjs";
import { pageMetadata, pageTexts } from "../../../lib/i18n.mjs";
import { fill } from "../../../lib/messages.mjs";
import kit from "../../../public/conformance.json";

export const generateMetadata = pageMetadata("languages", "/languages");

const LIBRARIES = {
  php: "/php", extension: "/php#extension", python: "/python", javascript: "/javascript", java: "/java", dotnet: "/dotnet",
  go: "/go", ruby: "/ruby", dart: "/dart", swift: "/swift", cpp: "/cpp", rust: "#rust",
};
const KIT = `{
  "valid":   [{"name": "...", "json": "[5, 5, 5]", "hex": "524f4a05..."}],
  "invalid": [{"name": "...", "hex": "524f4a04..."}]
}`;

export default async function Languages({ params }) {
  const { lang, t } = await pageTexts(params, "languages"), s = t.sections;
  const rows = Object.entries(LIBRARIES).map(([id, page]) => {
    const { name, requires, use } = s.libraries.rows[id];
    return [`[${name}](${page})`, <Package key={id} id={id} />, requires, use];
  });
  return (
    <DocPage lang={lang} page="languages" t={t} sections={{
      libraries: (
        <>
          <Table head={s.libraries.head} rows={[...rows, s.libraries.reference]} />
          <Paragraph>{s.libraries.examples}</Paragraph>
        </>
      ),
      rust: (
        <>
          <Code>{RUST.install}</Code>
          <Code>{RUST.usage}</Code>
          <Paragraph>{s.rust.write}</Paragraph>
          <Code>{RUST.builder}</Code>
          <Paragraph>{s.rust.read}</Paragraph>
          <Code>{RUST.columns}</Code>
        </>
      ),
      "new-language": (
        <>
          <Paragraph>{s["new-language"].needs}</Paragraph>
          <BulletList ordered items={s["new-language"].steps} />
          <Code>{KIT}</Code>
          <Paragraph>{fill(s["new-language"].kit, { valid: kit.valid.length, invalid: kit.invalid.length })}</Paragraph>
        </>
      ),
    }} />
  );
}
