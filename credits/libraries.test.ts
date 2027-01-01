import { expect, test } from "vitest";
import { type Additions, listLibraries } from "./libraries.ts";

const none: Additions = { missingTexts: [], embedded: [] };
const ship = { name: "ship", version: "1.0.0", identifier: "MIT", text: "Ship licence" };
const engine = { name: "engine", version: "3.0.0", identifier: "ISC", text: "Engine licence" };

test("lists libraries by name", () => {
  expect(listLibraries([ship, engine], none)).toEqual([engine, ship]);
});

test("a library with no licence text is an error that names it", () => {
  for (const text of [undefined, "  \n"]) {
    expect(() => listLibraries([engine, { ...ship, text }], none)).toThrow(/ship@1\.0\.0 has no licence text/);
  }
});

test("licence text that a library leaves out can be added", () => {
  const missingTexts = [{ name: "ship", version: "1.0.0", text: "Found licence" }];
  expect(listLibraries([{ ...ship, text: undefined }], { ...none, missingTexts })).toEqual([
    { ...ship, text: "Found licence" },
  ]);
});

test("a library copied into another is listed while that one ships", () => {
  const embedded = [{ ...engine, within: { name: "ship", version: "1.0.0" } }];
  expect(listLibraries([ship], { ...none, embedded })).toEqual([{ ...engine, within: "ship" }, ship]);
  expect(listLibraries([], { ...none, embedded })).toEqual([]);
});

test("additions made for another version are an error, so that they get checked", () => {
  const missingTexts = [{ name: "ship", version: "0.9.0", text: "Found licence" }];
  const embedded = [{ ...engine, within: { name: "ship", version: "0.9.0" } }];
  for (const additions of [{ ...none, missingTexts }, { ...none, embedded }]) {
    expect(() => listLibraries([ship], additions)).toThrow(/ship is now 1\.0\.0, but .* 0\.9\.0/);
  }
});
