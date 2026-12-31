import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { LOCALES } from "../content/locales.mjs";
import ROJSON from "../public/rojson.mjs";
import { describeBytes } from "./byte-view.mjs";
import { SAMPLES } from "./samples.mjs";

const json = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const kit = json("../public/conformance.json").valid.map((x) => ROJSON.parse(Buffer.from(x.hex, "hex")));

for (const { code } of LOCALES) {
  test(`the byte view covers every byte of every document, in ${code}`, () => {
    const { bytes: texts } = json(`../content/locales/${code}/converter.json`);
    for (const value of [...kit, ...Object.values(SAMPLES)]) {
      const bytes = ROJSON.stringify(value, null, { compress: false });
      let end = 0;
      for (const part of describeBytes(bytes, texts)) {
        assert.equal(part.start, end);
        assert.ok(part.end > part.start && part.text);
        assert.doesNotMatch(part.text, /undefined|\{(?:name|value|count|width|type|version)\}/);
        end = part.end;
      }
      assert.equal(end, bytes.length);
    }
  });
}
