import Shell from "../../components/Shell";
import { SITE_URL } from "../../content/links.mjs";
import { LOCALES } from "../../content/locales.mjs";
import { pageTexts } from "../../lib/i18n.mjs";

export const dynamicParams = false;
export const generateStaticParams = () => LOCALES.map((x) => ({ lang: x.code }));

export async function generateMetadata({ params }) {
  const { t } = await pageTexts(params, "ui");
  return { metadataBase: new URL(SITE_URL), title: { default: t.title, template: `%s | ${t.title}` }, description: t.description };
}

export default async function Layout({ children, params }) {
  const { lang, tag, t } = await pageTexts(params, "ui");
  return <Shell lang={lang} tag={tag} ui={t}>{children}</Shell>;
}
