import { structuredData } from "../lib/structured-data.mjs";

/** Description of the page for search engines. It shows nothing on the screen. */
export default function StructuredData({ lang, page, t }) {
  const json = JSON.stringify(structuredData(lang, page, t)).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
