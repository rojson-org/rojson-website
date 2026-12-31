import { SITE_URL, SOURCE_CODE, VERSION } from "../content/links.mjs";
import { LOCALES } from "../content/locales.mjs";
import { PAGE_REFERENCES, REFERENCES } from "../content/references.mjs";
import { alternates } from "./paths.mjs";

const ORGANIZATION = { "@id": `${SITE_URL}/#organization` };
const described = (id) => { const [type, name, url] = REFERENCES[id]; return { "@type": type, name, url }; };

/** What a page is about, in schema.org terms, for search engines. */
export function structuredData(lang, page, { title, heading, description }) {
  const inLanguage = LOCALES.find((x) => x.code === lang).tag;
  const { languages, mentions } = PAGE_REFERENCES[page];
  const isHome = page === "home", home = alternates(lang, "/").canonical;
  const url = isHome ? home : alternates(lang, `/${page}`).canonical;
  const library = languages && {
    "@type": "SoftwareSourceCode",
    "@id": `${url}#library`,
    name: "ROJSON",
    description,
    version: VERSION,
    license: "https://opensource.org/license/mit",
    codeRepository: SOURCE_CODE,
    programmingLanguage: languages.map(described),
  };
  const article = {
    "@type": isHome ? "WebPage" : "TechArticle",
    "@id": `${url}#page`,
    url,
    [isHome ? "name" : "headline"]: title,
    description,
    inLanguage,
    isPartOf: { "@id": `${home}#website` },
    ...(isHome ? {} : { author: ORGANIZATION }),
    ...(library ? { about: { "@id": library["@id"] } } : {}),
    ...(mentions.length ? { mentions: mentions.map(described) } : {}),
  };
  const breadcrumbs = {
    "@type": "BreadcrumbList",
    itemListElement: [["ROJSON", home], [heading, url]].map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })),
  };
  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", ...ORGANIZATION, name: "ROJSON", url: SITE_URL, logo: `${SITE_URL}/brand/png/rojson-symbol.png` },
      { "@type": "WebSite", "@id": `${home}#website`, name: "ROJSON", url: home, inLanguage, publisher: ORGANIZATION },
      article,
      ...(library ? [library] : []),
      ...(isHome ? [] : [breadcrumbs]),
    ],
  };
}
