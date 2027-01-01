import { DEFAULT_LOCALE, LOCALES } from "../content/locales.mjs";
import { withFallback } from "./messages.mjs";
import { alternates } from "./paths.mjs";

const SOCIAL_IMAGE = { url: "/preview.png", width: 2400, height: 1260, alt: "30,000 orders: 8.30 MB in JSON and 0.49 MB in ROJSON" };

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

/** generateMetadata of a page: title, description, its address in every language and the preview of its links. */
export const pageMetadata = (name, path) => async ({ params }) => {
  const { lang, t } = await pageTexts(params, name);
  const { title, description } = t, addresses = alternates(lang, path);
  return {
    title, description, alternates: addresses,
    openGraph: { type: "website", siteName: "ROJSON", title, description, url: addresses.canonical, images: [SOCIAL_IMAGE] },
    twitter: { card: "summary_large_image" },
  };
};
