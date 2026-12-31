import BulletList from "../../../components/BulletList";
import Contents from "../../../components/Contents";
import Paragraph from "../../../components/Paragraph";
import StructuredData from "../../../components/StructuredData";
import Table from "../../../components/Table";
import { BENCHMARKS } from "../../../content/links.mjs";
import { pageMetadata, pageTexts } from "../../../lib/i18n.mjs";
import measurements, { units } from "../../../lib/measurements.mjs";
import { fill } from "../../../lib/messages.mjs";

export const generateMetadata = pageMetadata("performance", "/performance");

const DATASETS = ["flat", "orders"];
const LANGUAGES = [["PHP", "php"], ["JavaScript", "javascript"], ["Java", "java"], [".NET", "dotnet"]];

const isCompressed = (x) => !x.variant && (x.format === "rojson" || x.format.includes(" + "));

function Measurements({ t, rows, size, time }) {
  const columns = [["bytes", size], ["write", time], ["read", time]];
  const cells = rows.map((x) => [
    x.variant ? fill(t.variants[x.variant], { format: x.format }) : x.format,
    ...columns.map(([key, format]) => {
      if (x[key] === null) return t.notApplicable;
      const smallest = Math.min(...rows.map((y) => y[key] ?? Infinity));
      return x[key] === smallest ? `**${format(x[key])}**` : format(x[key]);
    }),
  ]);
  return <Table numericFrom={1} highlight={([name]) => /^rojson/i.test(name)} head={t.columns} rows={cells} />;
}

export default async function Performance({ params }) {
  const { lang, tag, t } = await pageTexts(params, "performance"), format = units(tag);
  const large = { t, size: format.megabytes, time: format.milliseconds };
  const small = { t, size: format.bytes, time: format.microseconds };
  return (
    <>
      <StructuredData lang={lang} page="performance" t={t} />
      <section>
        <h1>{t.heading}</h1>
        <h2>{t.sizes.title}</h2>
        <ul className="bars">
          <li className="baseline"><span>{t.sizes.baseline}</span><i style={{ "--share": 100 }} /><b>100%</b></li>
          {measurements.sizes.map(({ id, json, rojson }) => (
            <li key={id}><span>{t.sizes.names[id]}</span><i style={{ "--share": (100 * rojson) / json }} /><b>{Math.round((100 * rojson) / json)}%</b></li>
          ))}
        </ul>
        <Paragraph>{t.sizes.note}</Paragraph>
      </section>

      <Contents items={[["python", "Python"], ["small", t.small.title], ...LANGUAGES.map(([name, key]) => [key, name]), ["method", t.method.title]]} />

      <section>
        <h2 id="python">Python</h2>
        <Paragraph>{t.python}</Paragraph>
        {DATASETS.map((id) => (
          <div key={id}>
            <h3>{fill(t.compressed, { dataset: t.datasets[id] })}</h3>
            <Measurements {...large} rows={measurements.python[id].filter(isCompressed)} />
            <h3>{fill(t.uncompressed, { dataset: t.datasets[id] })}</h3>
            <Measurements {...large} rows={measurements.python[id].filter((x) => !isCompressed(x))} />
          </div>
        ))}
      </section>

      <section>
        <h2 id="small">{t.small.title}</h2>
        <Paragraph>{t.small.text}</Paragraph>
        {Object.entries(measurements.small).map(([id, rows]) => (
          <div key={id}>
            <h3>{t.small.names[id]}</h3>
            <Measurements {...small} rows={rows} />
          </div>
        ))}
      </section>

      {LANGUAGES.map(([name, key]) => (
        <section key={key}>
          <h2 id={key}>{name}</h2>
          {DATASETS.map((id) => (
            <div key={id}>
              <h3>{t.datasets[id]}</h3>
              <Measurements {...large} rows={measurements[key][id]} />
            </div>
          ))}
        </section>
      ))}

      <section className="prose">
        <h2 id="method">{t.method.title}</h2>
        <BulletList items={t.method.items} />
        <Paragraph>{fill(t.method.repeat, { link: BENCHMARKS })}</Paragraph>
      </section>
    </>
  );
}
