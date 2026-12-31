import { expect, test } from "vitest";
import { createSmall } from "../history/small";
import { DAY, HOUR } from "../settings";
import { recentCommits } from "./recentCommits";

const small = createSmall();
const messages = (...args: Parameters<typeof recentCommits>) =>
  recentCommits(...args).commits.map(({ message }) => message);

test("nothing is recent before the first commit", () => {
  expect(recentCommits(small, small.start, 5)).toEqual({ commits: [], total: 0 });
});

test("a commit is recent from the moment that it lands", () => {
  const { time } = small.events[0]!;
  expect(recentCommits(small, time - 1, 5).total).toBe(0);
  expect(messages(small, time, 5)).toEqual(["Add a tide lookup endpoint"]);
});

test("the newest come first, up to a limit, and the rest are only counted", () => {
  const date = small.start + 15.5 * HOUR;
  expect(messages(small, date, 2)).toEqual([
    "Cache tide tables for a day",
    "Correct the harbour depth units",
  ]);
  expect(recentCommits(small, date, 2).total).toBe(4);
});

test("a repo has only its own commits, by anyone", () => {
  expect(messages(small, small.start + 9 * DAY, 3, { repoId: "web" })).toEqual([
    "Fix a typo on the home page",
    "Rename quay to berth",
    "Update dependencies",
  ]);
  expect(recentCommits(small, small.end, 3, { repoId: "notes" })).toEqual({ commits: [], total: 0 });
});

test("a person has only their own commits, in any repo", () => {
  // Both of these landed at the same moment.
  const { commits } = recentCommits(small, small.start + 9 * DAY, 2, { authorId: "ada" });
  expect(commits.map(({ repoId }) => repoId)).toEqual(["web", "api"]);
  expect(recentCommits(small, small.end, 2, { authorId: "nobody" }).total).toBe(0);
});
