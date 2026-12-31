import Paragraph from "../components/Paragraph";
import Shell from "../components/Shell";
import { DEFAULT_LOCALE } from "../content/locales.mjs";
import { messages } from "../lib/i18n.mjs";

export async function generateMetadata() {
  const { title, notFound } = await messages(DEFAULT_LOCALE.code, "ui");
  return { title: `${notFound.title} | ${title}` };
}

export default async function NotFound() {
  const { code, tag } = DEFAULT_LOCALE, ui = await messages(code, "ui");
  return (
    <Shell lang={code} tag={tag} ui={ui} switcher={false}>
      <section>
        <h1>{ui.notFound.title}</h1>
        <Paragraph className="intro">{ui.notFound.text}</Paragraph>
      </section>
    </Shell>
  );
}
