import Code from "../../../components/Code";
import DocPage from "../../../components/DocPage";
import Paragraph from "../../../components/Paragraph";
import Table from "../../../components/Table";
import { CPP } from "../../../content/snippets.mjs";
import { pageMetadata, pageTexts } from "../../../lib/i18n.mjs";

export const generateMetadata = pageMetadata("cpp", "/cpp");

export default async function Cpp({ params }) {
  const { lang, t } = await pageTexts(params, "cpp"), s = t.sections;
  return (
    <DocPage lang={lang} page="cpp" t={t} sections={{
      install: (
        <>
          <h3>{s.install.conan}</h3>
          <Code>{CPP.conan}</Code>
          <h3>{s.install.vcpkg}</h3>
          <Code>{CPP.vcpkg}</Code>
          <h3>{s.install.cmake}</h3>
          <Code>{CPP.cmake}</Code>
        </>
      ),
      usage: (
        <>
          <Code>{CPP.usage}</Code>
          <h3>{s.usage.untyped}</h3>
          <Code>{CPP.untyped}</Code>
          <h3>{s.usage.c}</h3>
          <Code>{CPP.c}</Code>
          <Paragraph>{s.usage.ownership}</Paragraph>
        </>
      ),
      options: (
        <>
          <Table {...s.options.table} />
          <Paragraph>{s.options.limits}</Paragraph>
        </>
      ),
      types: (
        <>
          <Table {...s.types.table} />
          <Paragraph>{s.types.order}</Paragraph>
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
