import { LOCALES } from "../content/locales.mjs";
import { PAGES } from "../content/pages.mjs";
import { alternates } from "../lib/paths.mjs";

export default function sitemap() {
  return PAGES.flatMap((page) => LOCALES.map(({ code }) => {
    const { canonical, languages } = alternates(code, `/${page}`);
    return { url: canonical, alternates: { languages } };
  }));
}
