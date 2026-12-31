import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { LOCALES } from "../content/locales.mjs";
import { PAGES } from "../content/pages.mjs";
import { PAGE_REFERENCES, REFERENCES } from "../content/references.mjs";
import { structuredData } from "./structured-data.mjs";

const names = PAGES.map((page) => page || "home");
const texts = (code, page) => JSON.parse(readFileSync(new URL(`../content/locales/${code}/${page}.json`, import.meta.url), "utf8"));

for (const { code } of LOCALES) {
  const [shortest, longest] = ["ja", "zh"].includes(code) ? [30, 125] : [70, 170];

  test(`${code} has a title and a description of its own for each page`, () => {
    const pages = names.map((page) => texts(code, page));
    for (const key of ["title", "description"]) assert.equal(new Set(pages.map((t) => t[key])).size, names.length, key);
    for (const { title, description } of pages) {
      assert.ok(title.length <= 65, title);
      assert.ok(description.length >= shortest && description.length <= longest, `${description.length}: ${description}`);
    }
  });

  test(`${code} describes each page to search engines`, () => {
    for (const page of names) {
      const { "@graph": graph } = structuredData(code, page, texts(code, page));
      const ids = new Set(graph.map((x) => x["@id"]));
      const article = graph.find((x) => x["@id"]?.endsWith("#page"));
      for (const { "@id": id } of [article.isPartOf, article.author, article.about].filter(Boolean)) assert.ok(ids.has(id), id);
      assert.equal(graph.some((x) => x["@type"] === "BreadcrumbList"), page !== "home");
      assert.doesNotMatch(JSON.stringify(graph), /undefined|null/);
    }
  });
}

test("each page only names references that exist", () => {
  assert.deepEqual(Object.keys(PAGE_REFERENCES).sort(), [...names].sort());
  for (const { languages = [], mentions } of Object.values(PAGE_REFERENCES)) for (const id of [...languages, ...mentions]) assert.ok(REFERENCES[id], id);
  for (const [, name, url] of Object.values(REFERENCES)) assert.equal(new URL(url).protocol, "https:", name);
});
