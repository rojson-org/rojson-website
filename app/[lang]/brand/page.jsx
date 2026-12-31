import BulletList from "../../../components/BulletList";
import DocPage from "../../../components/DocPage";
import LogoGrid from "../../../components/LogoGrid";
import Paragraph from "../../../components/Paragraph";
import Table from "../../../components/Table";
import { COLORS, contrast, rgb } from "../../../lib/colors.mjs";
import { pageMetadata, pageTexts } from "../../../lib/i18n.mjs";
import { fill } from "../../../lib/messages.mjs";

export const generateMetadata = pageMetadata("brand", "/brand");

export default async function Brand({ params }) {
  const { lang, tag, t } = await pageTexts(params, "brand"), s = t.sections;
  const ratio = (color) => contrast(COLORS.orange, color).toLocaleString(tag, { maximumFractionDigits: 1 });
  const rows = Object.entries(COLORS).map(([id, hex]) => {
    const [name, use] = s.colors.names[id];
    return [<span key={id} className="swatch"><i style={{ background: hex }} />{name}</span>, `\`${hex}\``, rgb(hex).join(", "), use];
  });
  return (
    <DocPage lang={lang} page="brand" t={t} sections={{
      logo: (
        <>
          <Paragraph>{s.logo.text}</Paragraph>
          <LogoGrid versions={s.logo.versions} download={s.logo.download} />
        </>
      ),
      colors: (
        <>
          <Table head={s.colors.head} rows={rows} />
          <Paragraph>{fill(s.colors.contrast, { black: ratio(COLORS.black), white: ratio(COLORS.white) })}</Paragraph>
        </>
      ),
      typography: <Paragraph>{s.typography.text}</Paragraph>,
      rules: <BulletList items={s.rules.items} />,
      guide: <Paragraph>{s.guide.text}</Paragraph>,
    }} />
  );
}
