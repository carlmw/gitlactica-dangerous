import { expect, test } from "vitest";
import { renderPage } from "./page.ts";

const html = renderPage({
  author: "Ann Author",
  repository: "https://example.com/repo",
  licence: "MIT",
  css: "a > b { color: red }",
  assets: [
    {
      what: [{ text: "Hull" }],
      source: [{ text: "hull file", url: "https://x.test/hull" }],
      author: [{ text: "Bo <b>" }],
      licence: [{ text: "CC0" }],
      copyright: [{ text: "(c) 2020 Bo" }],
    },
  ],
  libraries: [
    { name: "engine", version: "3.0.0", identifier: "ISC", text: "Engine <licence>", within: "ship" },
  ],
});

test("names the author, and links to the source and its licence", () => {
  expect(html).toMatch(/^<!doctype html>/i);
  expect(html).toContain("Ann Author");
  expect(html).toContain('<a href="https://example.com/repo">');
  expect(html).toContain('<a href="https://example.com/repo/blob/HEAD/LICENSE">MIT licence</a>');
});

test("lists each asset with its details", () => {
  expect(html).toContain('<a href="https://x.test/hull">hull file</a>');
  for (const text of ["Hull", "Bo &lt;b&gt;", "CC0", "(c) 2020 Bo"]) expect(html).toContain(text);
});

test("lists each library with its full licence text", () => {
  expect(html).toContain("engine 3.0.0");
  expect(html).toContain("ISC");
  expect(html).toContain("Included in ship");
  expect(html).toContain("Engine &lt;licence&gt;");
});

test("needs no script, and keeps its styles intact", () => {
  expect(html).not.toContain("<script");
  expect(html).toContain("<style>a > b { color: red }</style>");
});
