import { expect, test } from "vitest";
import { datasets } from "./history/datasets";
import { languageColour, languageColours, languageName, otherColour } from "./languages";

test("every language in the made-up data has its own GitHub colour", () => {
  const used = Object.values(datasets).flatMap(({ create }) => {
    const { repos, events } = create();
    return [...repos, ...events.flatMap(({ changes }) => changes)].map(({ language }) => language);
  });
  const missing = [...new Set(used)].filter((language) => language !== null && !languageColours.has(language));
  expect(missing).toEqual([]);
});

test("unknown languages keep their name but share a colour with no language", () => {
  expect(languageColour("TypeScript")).toBe("#3178c6");
  expect(languageColour("Klingon")).toBe(otherColour);
  expect(languageColour(null)).toBe(otherColour);
  expect([languageName("Klingon"), languageName(null)]).toEqual(["Klingon", "Other"]);
});
