import assert from "node:assert/strict";
import test from "node:test";
import { SITE_URL } from "../content/links.mjs";
import { PAGES } from "../content/pages.mjs";
import { fullText, shortText } from "./text-version.mjs";

test("the short text links to every page", () => {
  const text = shortText();
  for (const page of PAGES.filter(Boolean)) assert.ok(text.includes(`(${SITE_URL}/${page})`), page);
});

test("the full text has code in every language and the specification", () => {
  const text = fullText();
  for (const code of [
    "composer require", "pip install", "npm install", "dotnet add", "go get", "bundle add", "dart pub add", "cargo add", "vcpkg add",
    "client.php", "server.py", "server.ts", "Server.kt", "Server.java", "Program.cs", "server/main.go", "server.rb", "bin/server.dart", "Shop.swift", "client.cpp", "src/main.rs",
    "## Conformance",
  ]) assert.ok(text.includes(code), code);
  assert.doesNotMatch(text, /undefined|\[object|[–—]/);
});
