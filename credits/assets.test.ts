import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { parseAssets } from "./assets.ts";

const base = "https://example.com/repo/";
const head = `# Outside assets

| What | Where it is used | Source | Author | Licence | Copyright |
|---|---|---|---|---|---|
`;

test("reads each asset, with its links", () => {
  const row = "| Hull | [`a.ts`](a.ts) | [the `hull` file](https://x.test/hull) | Ann | [MIT](hull.txt) | (c) 2020 Ann |";
  expect(parseAssets(`${head}${row}\n\nMore words.`, base)).toEqual([
    {
      what: [{ text: "Hull" }],
      source: [{ text: "the hull file", url: "https://x.test/hull" }],
      author: [{ text: "Ann" }],
      licence: [{ text: "MIT", url: "https://example.com/repo/hull.txt" }],
      copyright: [{ text: "(c) 2020 Ann" }],
    },
  ]);
});

test("keeps the words around a link", () => {
  const row = "| Hull | a | from [here](https://x.test), cut | Ann | MIT | (c) Ann |";
  expect(parseAssets(head + row, base)[0]?.source).toEqual([
    { text: "from " },
    { text: "here", url: "https://x.test/" },
    { text: ", cut" },
  ]);
});

test("an asset with something missing is an error", () => {
  expect(() => parseAssets(`${head}| Hull | a | b | Ann | MIT | |`, base)).toThrow("Hull has no Copyright");
  expect(() => parseAssets(`${head}| Hull | a | b | Ann | MIT |`, base)).toThrow("Hull has no Copyright");
});

test("a missing table or column is an error", () => {
  expect(() => parseAssets("# Outside assets", base)).toThrow("no What column");
  expect(() => parseAssets(head.replace("Author", "By"), base)).toThrow("no Author column");
});

test("ASSETS.md can be read", () => {
  const assets = parseAssets(readFileSync("ASSETS.md", "utf8"), base);
  expect(assets.map(({ what }) => what[0]?.text)).toContain("GitHub's language colours");
});
