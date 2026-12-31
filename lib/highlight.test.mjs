import assert from "node:assert/strict";
import { test } from "node:test";
import * as snippets from "../content/snippets.mjs";
import { highlight } from "./highlight.mjs";

test("highlighting keeps the text of every snippet", () => {
  for (const { start } of Object.values(snippets)) {
    if (!start) continue;
    for (const line of start.split("\n")) assert.equal(highlight(line).map((part) => part.text).join(""), line);
  }
});

test("highlighting tells functions, strings and keywords apart", () => {
  const kinds = Object.fromEntries(highlight('const ids = ROJSON.parse(bytes, null, { fields: ["id"] });').map(({ text, kind }) => [text, kind]));
  assert.deepEqual([kinds.const, kinds.ROJSON, kinds.parse, kinds['"id"'], kinds.bytes], ["keyword", "type", "function", "string", "plain"]);
});
