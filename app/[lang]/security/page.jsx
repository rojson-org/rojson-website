import BulletList from "../../../components/BulletList";
import DocPage from "../../../components/DocPage";
import Paragraph from "../../../components/Paragraph";
import Table from "../../../components/Table";
import { REPORT_VULNERABILITY } from "../../../content/links.mjs";
import { pageMetadata, pageTexts } from "../../../lib/i18n.mjs";
import { fill } from "../../../lib/messages.mjs";

export const generateMetadata = pageMetadata("security", "/security");

export default async function Security({ params }) {
  const { lang, t } = await pageTexts(params, "security"), s = t.sections;
  return (
    <DocPage lang={lang} page="security" t={t} sections={{
      limits: (
        <>
          <Paragraph>{s.limits.reason}</Paragraph>
          <Table {...s.limits.table} />
          <Paragraph>{s.limits.php}</Paragraph>
          <Paragraph>{s.limits.raise}</Paragraph>
          <Table {...s.limits.options} />
        </>
      ),
      servers: (
        <>
          <BulletList items={s.servers.items} />
          <Paragraph>{s.servers.examples}</Paragraph>
        </>
      ),
      "not-covered": <BulletList items={s["not-covered"].items} />,
      tests: <BulletList items={s.tests.items} />,
      report: <Paragraph>{REPORT_VULNERABILITY ? fill(s.report.open, { link: REPORT_VULNERABILITY }) : s.report.pending}</Paragraph>,
    }} />
  );
}
