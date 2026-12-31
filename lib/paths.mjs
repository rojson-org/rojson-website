import { DEFAULT_LOCALE, LOCALES } from "../content/locales.mjs";
import { SITE_URL } from "../content/links.mjs";

const CODES = LOCALES.map((x) => x.code).join("|");

/** Address of a page in one language: `/format` in the default one, `/pt/format` in the others. */
export function localePath(lang, path) {
  if (lang === DEFAULT_LOCALE.code) return path;
  return `/${lang}${path.replace(/^\/(?=$|#)/, "")}`;
}

/** The same path without the language. */
export const barePath = (path) => path.replace(new RegExp(`^/(?:${CODES})(?=/|$)`), "") || "/";

/** Canonical address of a page and its address in every language. */
export function alternates(lang, path) {
  const url = (code) => SITE_URL + localePath(code, path).replace(/^\/$/, "");
  return {
    canonical: url(lang),
    languages: { ...Object.fromEntries(LOCALES.map((x) => [x.tag, url(x.code)])), "x-default": url(DEFAULT_LOCALE.code) },
  };
}
