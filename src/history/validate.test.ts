import { describe, expect, test } from "vitest";
import type { History } from "./types";
import { validateHistory } from "./validate";

function validHistory(): History {
  return {
    start: 1000,
    end: 9000,
    repos: [
      { id: "r1", name: "acme/api", createdAt: 0, language: "Go", linesAtStart: 50 },
      { id: "r2", name: "acme/web", createdAt: 3000, language: null, linesAtStart: 0 },
    ],
    people: [
      { id: "p1", name: "Ada", login: "ada", kind: "human" },
      { id: "p2", name: "Build bot", login: null, kind: "bot" },
    ],
    viewerId: "p1",
    events: [commit("c1", 2000), commit("c2", 3000, "r2"), commit("c3", 3000)],
  };
}

function commit(id: string, time: number, repoId = "r1") {
  return {
    type: "commit" as const,
    id,
    time,
    repoId,
    authorId: "p1",
    message: "Change something",
    changes: [{ language: "Go", added: 3, removed: 1 }],
  };
}

/** Breaks a valid history and returns the errors. */
function errorsAfter(breakIt: (history: History) => void) {
  const history = validHistory();
  breakIt(history);
  const result = validateHistory(history);
  return result.ok ? [] : result.errors;
}

test("a valid history is returned as it is", () => {
  const history = validHistory();
  expect(validateHistory(history)).toEqual({ ok: true, history });
});

test("a viewer is optional", () => {
  expect(errorsAfter((h) => (h.viewerId = null))).toEqual([]);
});

test.each([null, undefined, "text", 3, []])("%j is not a history", (input) => {
  expect(validateHistory(input)).toEqual({
    ok: false,
    errors: ["The history must be an object."],
  });
});

test("missing fields are each reported", () => {
  expect(validateHistory({})).toEqual({
    ok: false,
    errors: [
      "start must be a time in whole milliseconds since 1970, but is missing.",
      "end must be a time in whole milliseconds since 1970, but is missing.",
      "repos must be a list, but is missing.",
      "people must be a list, but is missing.",
      "events must be a list, but is missing.",
      "viewerId must be a person's id or null, but is missing.",
    ],
  });
});

test("items of the wrong kind are reported without crashing", () => {
  const broken = { ...validHistory(), repos: [null], people: ["Ada"], events: [7] };
  expect(validateHistory(broken)).toMatchObject({
    ok: false,
    errors: [
      "repos[0] must be an object, but is null.",
      'people[0] must be an object, but is "Ada".',
      "events[0] must be an object, but is 7.",
      'viewerId is "p1", but nobody has that id.',
    ],
  });
});

describe("specific errors", () => {
  test.each<[string, (h: History) => void, string]>([
    [
      "an end before the start",
      (h) => {
        h.end = 1000;
        h.repos = [];
        h.events = [];
      },
      "end must be after start.",
    ],
    [
      "a time that isn't a number",
      (h) => (h.repos[0]!.createdAt = NaN),
      "repos[0].createdAt must be a time in whole milliseconds since 1970, but is NaN.",
    ],
    [
      "a time too large to be a date",
      (h) => (h.repos[0]!.createdAt = -1e16),
      "repos[0].createdAt must be a time in whole milliseconds since 1970, but is -10000000000000000.",
    ],
    [
      "a repo id used twice",
      (h) => h.repos.push({ ...h.repos[0]! }),
      'repos[2].id is "r1", which is already used.',
    ],
    [
      "a repo name with no owner",
      (h) => (h.repos[0]!.name = "api"),
      'repos[0].name must be like "owner/name", but is "api".',
    ],
    [
      "an empty language",
      (h) => (h.repos[0]!.language = ""),
      'repos[0].language must be some text or null, but is "".',
    ],
    [
      "negative lines",
      (h) => (h.repos[0]!.linesAtStart = -1),
      "repos[0].linesAtStart must be a whole number, 0 or more, but is -1.",
    ],
    [
      "lines before the repo exists",
      (h) => (h.repos[1]!.linesAtStart = 5),
      "repos[1].linesAtStart must be 0, because the repo is created after the start.",
    ],
    [
      "a repo created after the end",
      (h) => {
        h.repos[1]!.createdAt = 9001;
        h.events = [];
      },
      "repos[1].createdAt is after the end.",
    ],
    [
      "a person id used twice",
      (h) => (h.people[1]!.id = "p1"),
      'people[1].id is "p1", which is already used.',
    ],
    [
      "a person with no name",
      (h) => (h.people[0]!.name = ""),
      'people[0].name must be some text, but is "".',
    ],
    [
      "an unknown kind of person",
      (h) => (h.people[0]!.kind = "cat" as "bot"),
      'people[0].kind must be "human" or "bot", but is "cat".',
    ],
    [
      "an unknown viewer",
      (h) => (h.viewerId = "p9"),
      'viewerId is "p9", but nobody has that id.',
    ],
    [
      "an unknown kind of event",
      (h) => (h.events[0]!.type = "push" as "commit"),
      'events[0].type must be "commit", but is "push".',
    ],
    [
      "an event id used twice",
      (h) => (h.events[1]!.id = "c1"),
      'events[1].id is "c1", which is already used.',
    ],
    [
      "a commit to an unknown repo",
      (h) => (h.events[0]!.repoId = "r9"),
      'events[0].repoId is "r9", but no repo has that id.',
    ],
    [
      "a commit by an unknown person",
      (h) => (h.events[0]!.authorId = "p9"),
      'events[0].authorId is "p9", but nobody has that id.',
    ],
    [
      "a commit before its repo exists",
      (h) => (h.events[0]!.repoId = "r2"),
      "events[0].time is before its repo is created.",
    ],
    [
      "a commit before the start",
      (h) => (h.events[0]!.time = 999),
      "events[0].time is outside the history's start and end.",
    ],
    [
      "a commit after the end",
      (h) => (h.events[2]!.time = 9001),
      "events[2].time is outside the history's start and end.",
    ],
    [
      "commits out of time order",
      (h) => (h.events[2]!.time = 2500),
      "events[2] is out of order. Events must be ordered by time, then id.",
    ],
    [
      "commits at the same time out of id order",
      (h) => h.events.push({ ...h.events[2]!, id: "c0" }),
      "events[3] is out of order. Events must be ordered by time, then id.",
    ],
    [
      "a message that isn't text",
      (h) => (h.events[0]!.message = 4 as unknown as string),
      "events[0].message must be text, but is 4.",
    ],
    [
      "changes that aren't a list",
      (h) => (h.events[0]!.changes = {} as []),
      "events[0].changes must be a list, but is an object.",
    ],
    [
      "a fraction of a line",
      (h) => (h.events[0]!.changes[0]!.added = 1.5),
      "events[0].changes[0].added must be a whole number, 0 or more, but is 1.5.",
    ],
    [
      "negative lines removed",
      (h) => (h.events[0]!.changes[0]!.removed = -2),
      "events[0].changes[0].removed must be a whole number, 0 or more, but is -2.",
    ],
  ])("%s", (_name, breakIt, message) => {
    expect(errorsAfter(breakIt)).toEqual([message]);
  });
});

test("a commit can have no changes and an empty message", () => {
  expect(
    errorsAfter((h) => {
      h.events[0]!.changes = [];
      h.events[0]!.message = "";
    }),
  ).toEqual([]);
});
