import Contents from "../../../components/Contents";
import Converter from "../../../components/Converter";
import ImageExample from "../../../components/ImageExample";
import Paragraph from "../../../components/Paragraph";
import StructuredData from "../../../components/StructuredData";
import { messages, pageMetadata, pageTexts } from "../../../lib/i18n.mjs";
import { pretty, SAMPLES } from "../../../lib/samples.mjs";

export const generateMetadata = pageMetadata("examples", "/examples");

const IDS = ["people", "orders", "sequence", "image", "glossary", "recipe", "weather-station", "calendar", "settings"];

export default async function Examples({ params }) {
  const { lang, t } = await pageTexts(params, "examples"), converter = await messages(lang, "converter");
  return (
    <>
      <StructuredData lang={lang} page="examples" t={t} />
      <section>
        <h1>{t.heading}</h1>
        <Paragraph className="intro">{t.intro}</Paragraph>
      </section>
      <Contents items={IDS.map((id) => [id, t.sections[id].title])} />
      {IDS.map((id) => (
        <section key={id}>
          <h2 id={id}>{t.sections[id].title}</h2>
          {id === "image" ? <ImageExample t={converter} /> : (
            <>
              <Paragraph>{t.sections[id].text}</Paragraph>
              <Converter t={converter} initial={pretty(SAMPLES[id])} />
            </>
          )}
        </section>
      ))}
    </>
  );
}
