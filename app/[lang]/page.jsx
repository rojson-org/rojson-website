import Comparison from "../../components/Comparison";
import Figures from "../../components/Figures";
import LanguageList from "../../components/LanguageList";
import Paragraph from "../../components/Paragraph";
import Playground from "../../components/Playground";
import Story from "../../components/Story";
import StructuredData from "../../components/StructuredData";
import { messages, pageMetadata, pageTexts } from "../../lib/i18n.mjs";
import measurements, { find, units } from "../../lib/measurements.mjs";
import { fill } from "../../lib/messages.mjs";

const metadata = pageMetadata("home", "/");

export async function generateMetadata(props) {
  const { title, ...rest } = await metadata(props);
  return { ...rest, title: { absolute: title } };
}

const NAMES_WRITTEN = { json: 720, rojson: 4 };
const ORDERS = { json: "orjson", zlib: "orjson + zlib", rojson: "rojson" };

function figures(tag, texts) {
  const { megabytes, milliseconds, ratio } = units(tag);
  const json = find(measurements.python.orders, ORDERS.zlib), rojson = find(measurements.python.orders, ORDERS.rojson);
  return [
    { id: "size", value: `${Math.round(100 - (100 * rojson.bytes) / json.bytes)}%`, text: fill(texts.size, { json: megabytes(json.bytes), rojson: megabytes(rojson.bytes) }) },
    ...["read", "write"].map((id) => ({
      id, value: ratio(json[id] / rojson[id]), text: fill(texts[id], { json: milliseconds(json[id]), rojson: milliseconds(rojson[id]) }),
    })),
  ];
}

function squares(tag) {
  const { megabytes } = units(tag), largest = find(measurements.python.orders, ORDERS.json).bytes;
  return Object.entries({ json: "JSON", zlib: "JSON + zlib", rojson: "ROJSON" }).map(([id, label]) => {
    const { bytes } = find(measurements.python.orders, ORDERS[id]);
    return { id, label, value: megabytes(bytes), side: Math.sqrt(bytes / largest).toFixed(4) };
  });
}

export default async function Home({ params }) {
  const { lang, tag, t } = await pageTexts(params, "home");
  return (
    <>
      <StructuredData lang={lang} page="home" t={t} />
      <Story t={t} sizes={squares(tag)} written={NAMES_WRITTEN} />

      <section id="converter" className="wide">
        <h2>{t.converter.title}</h2>
        <Paragraph>{t.converter.text}</Paragraph>
        <Playground t={await messages(lang, "converter")} />
      </section>

      <Figures title={t.figures.title} more={t.figures.more} items={figures(tag, t.figures)} />

      <section className="wide languages-section">
        <h2>{t.code.title}</h2>
        <LanguageList reference={t.code.reference} />
        <Paragraph>{t.code.more}</Paragraph>
      </section>

      <section className="wide differences">
        <h2>{t.differences.title}</h2>
        <Comparison {...t.differences.table} />
      </section>
    </>
  );
}
