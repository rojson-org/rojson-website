import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SITE_URL, SOURCE_CODE, VERSION } from "../content/links.mjs";
import { DEFAULT_LOCALE } from "../content/locales.mjs";
import { LANGUAGE_PAGES, PAGES } from "../content/pages.mjs";
import * as snippets from "../content/snippets.mjs";

const read = (path) => readFileSync(join(process.cwd(), "content", path), "utf8");
const texts = (page) => JSON.parse(read(`locales/${DEFAULT_LOCALE.code}/${page || "home"}.json`));
const block = (title, code) => `### ${title}\n\n\`\`\`\n${code}\n\`\`\``;

const SNIPPETS = { install: "Install", start: "First example", usage: "Write and read", stream: "One record at a time" };
const LANGUAGES = [
  ["PHP", snippets.PHP, "php"], ["Python", snippets.PYTHON, "python"], ["Node.js", snippets.JAVASCRIPT, "javascript"], ["TypeScript", {}, "typescript"],
  ["Java", snippets.JAVA, "java"], ["Kotlin", {}, "kotlin"], ["C#", snippets.DOTNET, "dotnet"], ["Go", snippets.GO, "go"], ["Ruby", snippets.RUBY, "ruby"],
  ["Dart", snippets.DART, "dart"], ["Swift", snippets.SWIFT, "swift"], ["C++", { install: snippets.CPP.vcpkg, ...snippets.CPP }, "cpp"], ["Rust", snippets.RUST, "rust"],
];
const SOURCE_FILE = /\.(php|py|m?js|ts|java|kt|cs|go|rb|dart|swift|cpp|rs)$/;

function introduction() {
  return `# ROJSON

> ${texts("").description}

- Version: ${VERSION}. A file opens in the same 0.x version that wrote it.
- File extension: \`.rojson\`. HTTP content type: \`application/vnd.rojson\`.
- A file holds bytes, not text. All data that fits in JSON fits in ROJSON.
- License: MIT. Source code: ${SOURCE_CODE}`;
}

/** Index of the site in plain text, with the address of each page. */
export function shortText() {
  const list = (pages) => pages.map((page) => {
    const { heading, description } = texts(page);
    return `- [${heading}](${SITE_URL}/${page}): ${description}`;
  }).join("\n");
  return `${introduction()}

## Documentation

- [Code in every language and the specification, in one text file](${SITE_URL}/llms-full.txt)
${list(PAGES.filter((page) => page && !LANGUAGE_PAGES.includes(page)))}

## Libraries

${list(LANGUAGE_PAGES)}
- [Rust](${SITE_URL}/languages#rust): Installation and code for the Rust library.

## Files

- [Test kit](${SITE_URL}/conformance.json): valid and invalid files, to check a library in another language.
`;
}

/** Code in every language and the specification, in one text. */
export function fullText() {
  const examples = JSON.parse(read("quickstart.json"));
  const languages = LANGUAGES.map(([name, code, id]) => [
    `## ${name}`,
    ...Object.entries(SNIPPETS).filter(([key]) => code[key]).map(([key, title]) => block(title, code[key])),
    ...Object.entries(examples[id]).filter(([file]) => SOURCE_FILE.test(file)).map(([file, source]) => block(`Orders API: ${file}`, source)),
  ].join("\n\n"));
  return `${[introduction(), ...languages, read(`spec.${DEFAULT_LOCALE.code}.md`).trim()].join("\n\n")}\n`;
}

/** Response with a text for programs to read. Search results keep showing the pages. */
export const textResponse = (text) => new Response(text, {
  headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex" },
});
