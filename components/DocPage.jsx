import Contents from "./Contents";
import RichText from "./RichText";
import StructuredData from "./StructuredData";

/** Page with a title, an introduction and one titled section for each entry of `sections`, keyed by anchor. */
export default function DocPage({ lang, page, t, sections }) {
  const ids = Object.keys(sections);
  return (
    <>
      <StructuredData lang={lang} page={page} t={t} />
      <section>
        <h1>{t.heading}</h1>
        <p className="intro"><RichText>{t.intro}</RichText></p>
      </section>
      <Contents items={ids.map((id) => [id, t.sections[id].tab ?? t.sections[id].title])} />
      <section className="prose">
        {ids.map((id) => (
          <div key={id}>
            <h2 id={id}>{t.sections[id].title}</h2>
            {sections[id]}
          </div>
        ))}
      </section>
    </>
  );
}
