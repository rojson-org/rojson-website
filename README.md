# rojson.org

The website of ROJSON. ROJSON stores and transports data in `.rojson` files. Each field name is written once, and you can open only the fields you need.

You need Node.js 22 or later.

```
npm install
npm run dev
```

The site opens at http://localhost:3000.

| Command | What it does |
|---|---|
| `npm run build` | Generates all pages. `npm start` serves them. |
| `npm test` | Checks the texts of every language and the byte view of the converter. |
| `npm run sync` | Copies the files that the site takes from the other repositories. |

## Files from the other repositories

The specification, the test kit, the examples and the JavaScript library come from [rojson](https://github.com/rojson-org/rojson). The logo files come from [rojson-brand](https://github.com/rojson-org/rojson-brand), and the measurements come from [rojson-benchmarks](https://github.com/rojson-org/rojson-benchmarks). This repository has a copy of them, so the site builds on its own.

To update the copies, clone the repositories side by side and run `npm run sync` in `rojson-website`:

```
rojson/
rojson-benchmarks/
rojson-brand/
rojson-website/
```

## Folders

| Path | Content |
|---|---|
| `app/[lang]/` | One folder for each page |
| `components/` | The parts that the pages share |
| `content/locales/` | All texts, with one folder for each language |
| `content/snippets.mjs` | Code samples, the same in every language |
| `content/links.mjs` | Version, site address, package names and links |
| `content/measurements.json` | Numbers of the performance page |
| `lib/` | Functions and tests |

Texts accept a small markup: `` `code` ``, `**bold**` and `[label](/page)`. Links start with `/` and do not include the language. Keep the names in braces, such as `{language}`.

## Add a language

1. Copy `content/locales/en` to a folder named after the language code, such as `content/locales/it`.
2. Translate the values. Do not change the keys.
3. Add one line to `content/locales.mjs`.
4. Run `npm test`.

To translate the specification too, add `content/spec.it.md` with the same headings in the same order. Without that file, the page shows the English one.

English has no prefix in the address (`/format`). Every other language has its code (`/pt/format`). A text that is missing from a language appears in English, and `npm test` reports it.

## Deploy on Vercel

Import the repository. No other setting is needed.

## Fonts

Archivo, Red Hat Mono and Roboto Flex use the SIL Open Font License. The license files are next to the fonts, in `app/`. Roboto Flex has only the Cyrillic letters. Japanese and Chinese use the fonts of the reader's system.

## License

The code and the texts of the site use the [MIT license](LICENSE). It does not cover the fonts, nor the logo files in `public/brand/`, which follow [these rules](https://github.com/rojson-org/rojson-brand/blob/main/LICENSE.md).
