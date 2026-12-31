import { expect, test } from "vitest";
import type { Change } from "../history/types";
import { languageLabel, languagesOf, linesChanged, summaryOf } from "./words";

const change = (language: string | null, added: number, removed: number): Change => ({
  language,
  added,
  removed,
});

test("a message is shown by its first line with anything in it", () => {
  expect(summaryOf("Add a map\n\nIt shows every berth.")).toBe("Add a map");
  expect(summaryOf("\r\n  Add   a\tmap  \r\nMore")).toBe("Add a map");
});

test("a message with nothing in it says so", () => {
  expect(summaryOf("")).toBe("No message");
  expect(summaryOf(" \n\t\n")).toBe("No message");
});

test("a very long line is cut short, without splitting a character", () => {
  expect(summaryOf("a".repeat(120))).toBe("a".repeat(120));
  expect(summaryOf("a".repeat(121))).toBe(`${"a".repeat(119)}…`);
  expect(summaryOf("🚀".repeat(5000))).toBe(`${"🚀".repeat(119)}…`);
});

test("characters that would reorder the text around them are removed", () => {
  expect(summaryOf("Fix \u202Egnp.exe\u202C \u2066now\u2069")).toBe("Fix gnp.exe now");
});

test("lines changed are put in words", () => {
  expect(linesChanged([change("Go", 84, 6)])).toBe("84 lines added, 6 removed");
  expect(linesChanged([change("Go", 1, 1)])).toBe("1 line added, 1 removed");
  expect(linesChanged([change("Go", 2000, 0), change("CSS", 350, 0)])).toBe("2,350 lines added");
  expect(linesChanged([change("Go", 0, 640)])).toBe("640 lines removed");
});

test("a commit with no changes says so", () => {
  expect(linesChanged([])).toBe("No lines changed");
  expect(linesChanged([change("Go", 0, 0)])).toBe("No lines changed");
  expect(languagesOf([])).toEqual({ languages: [], more: 0 });
  expect(languagesOf([change("Go", 0, 0)])).toEqual({ languages: [], more: 0 });
});

test("the languages with the most lines changed come first, and the rest are counted", () => {
  const changes = [
    change("CSS", 5, 0),
    change("Go", 0, 40),
    change(null, 10, 10),
    change("CSS", 30, 1),
    change("HTML", 2, 0),
    change("SQL", 1, 0),
  ];
  expect(languagesOf(changes)).toEqual({ languages: ["Go", "CSS", null], more: 2 });
});

test("lines in no known language are called other", () => {
  expect(languageLabel(null)).toBe("Other");
  expect(languageLabel("Go")).toBe("Go");
  expect(languageLabel("Klingon")).toBe("Klingon");
});
