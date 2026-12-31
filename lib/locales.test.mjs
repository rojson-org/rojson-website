import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { DEFAULT_LOCALE, LOCALES } from "../content/locales.mjs";
import { SPEC_ANCHORS } from "../content/pages.mjs";
import { withFallback } from "./messages.mjs";
import { alternates, barePath, localePath } from "./paths.mjs";

const content = new URL("../content/", import.meta.url);
const texts = (code) => {
  const folder = new URL(`locales/${code}/`, content);
  return Object.fromEntries(readdirSync(folder).map((file) => [file, JSON.parse(readFileSync(new URL(file, folder), "utf8"))]));
};
const entries = (x, path = "") => (typeof x === "object" && x !== null
  ? Object.entries(x).flatMap(([key, value]) => entries(value, `${path}/${key}`)) : [[path, x]]);
const placeholders = (text) => (text.match(/\{\w+\}/g) ?? []).sort();
const links = (text) => [...text.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]).sort();

const english = new Map(entries(texts(DEFAULT_LOCALE.code)));
const pluralForms = /^\/converter\.json\/namesWritten\//;

for (const { code } of LOCALES) {
  test(`${code} has the same keys, placeholders and links as ${DEFAULT_LOCALE.code}`, () => {
    const translated = new Map(entries(texts(code)));
    const keys = (map) => [...map.keys()].filter((key) => !pluralForms.test(key)).sort();
    assert.deepEqual(keys(translated), keys(english));
    for (const [key, text] of translated) {
      assert.ok(typeof text === "string" && (text || english.get(key) === ""), `empty text: ${key}`);
      if (pluralForms.test(key)) continue;
      if (key.endsWith("/id")) assert.equal(text, english.get(key), key);
      assert.deepEqual(placeholders(text), placeholders(english.get(key)), `placeholders of ${key}`);
      assert.deepEqual(links(text), links(english.get(key)), `links of ${key}`);
    }
  });

  test(`${code} has no em or en dash`, () => {
    for (const [key, text] of entries(texts(code))) assert.doesNotMatch(text, /[–—]/, key);
    const spec = new URL(`spec.${code}.md`, content);
    if (existsSync(spec)) assert.doesNotMatch(readFileSync(spec, "utf8"), /[–—]/, `spec.${code}.md`);
  });

  test(`the specification in ${code} has one section for each anchor`, () => {
    const spec = new URL(`spec.${code}.md`, content);
    if (!existsSync(spec)) return;
    assert.equal(readFileSync(spec, "utf8").match(/^## /gm).length, SPEC_ANCHORS.length);
  });
}

test("a missing text falls back to the default language", () => {
  const fallback = { a: "A", b: { c: "C", d: ["1", "2"] } };
  assert.deepEqual(withFallback(fallback, { b: { d: ["x"] }, extra: "z" }), { a: "A", b: { c: "C", d: ["x", "2"] } });
  assert.deepEqual(withFallback(fallback, null), fallback);
});

test("addresses", () => {
  assert.equal(localePath("en", "/format"), "/format");
  assert.equal(localePath("pt", "/"), "/pt");
  assert.equal(localePath("pt", "/format#file"), "/pt/format#file");
  assert.deepEqual(["/", "/en", "/pt", "/en/go", "/pt/go", "/python"].map(barePath), ["/", "/", "/", "/go", "/go", "/python"]);
  assert.deepEqual(alternates("pt", "/go"), {
    canonical: "https://rojson.org/pt/go",
    languages: {
      en: "https://rojson.org/go", es: "https://rojson.org/es/go", "pt-BR": "https://rojson.org/pt/go", fr: "https://rojson.org/fr/go",
      de: "https://rojson.org/de/go", ru: "https://rojson.org/ru/go", ja: "https://rojson.org/ja/go", "zh-CN": "https://rojson.org/zh/go",
      "x-default": "https://rojson.org/go",
    },
  });
});
