import { DEFAULT_LOCALE, LOCALES } from "../content/locales.mjs";
import { withFallback } from "./messages.mjs";
import { alternates } from "./paths.mjs";

const read = (lang, name) => import(`../content/locales/${lang}/${name}.json`).then((x) => x.default);

/** Texts of one file in content/locales, in the given language. */
export async function messages(lang, name) {
  const fallback = await read(DEFAULT_LOCALE.code, name);
  return lang === DEFAULT_LOCALE.code ? fallback : withFallback(fallback, await read(lang, name).catch(() => null));
}

/** Language and texts of a page, from its route parameters. */
export async function pageTexts(params, name) {
  const { lang } = await params;
  return { lang, tag: LOCALES.find((x) => x.code === lang).tag, t: await messages(lang, name) };
}

/** generateMetadata of a page: title, description and its address in every language. */
export const pageMetadata = (name, path) => async ({ params }) => {
  const { lang, t } = await pageTexts(params, name);
  return { title: t.title, description: t.description, alternates: alternates(lang, path) };
};
