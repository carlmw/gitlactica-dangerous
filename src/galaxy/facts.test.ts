import { describe, expect, test } from "vitest";
import type { Change, History } from "../history/types";
import { commitDateAfter, commitDateBefore, factsAt } from "./facts";

function commit(id: string, time: number, repoId: string, ...changes: [number, number][]) {
  return {
    type: "commit" as const,
    id,
    time,
    repoId,
    authorId: "p1",
    message: "",
    changes: changes.map(([added, removed]): Change => ({ language: "Go", added, removed })),
  };
}

const history: History = {
  start: 1000,
  end: 9000,
  repos: [
    { id: "old", name: "acme/old", createdAt: 0, language: "Go", linesAtStart: 100 },
    { id: "new", name: "acme/new", createdAt: 4000, language: "Go", linesAtStart: 0 },
    { id: "quiet", name: "acme/quiet", createdAt: 1000, language: null, linesAtStart: 7 },
  ],
  people: [{ id: "p1", name: "Ada", login: "ada", kind: "human" }],
  viewerId: "p1",
  events: [
    commit("c1", 2000, "old", [30, 10], [5, 0]),
    commit("c2", 3000, "old", [0, 500]),
    commit("c3", 5000, "new", [40, 0]),
    commit("c4", 6000, "old", [8, 3]),
    commit("c5", 6000, "new", [2, 0]),
    commit("c6", 7000, "new"),
  ],
};

const sizesAt = (date: number) => Object.fromEntries(factsAt(history, date).trueSizes);
const commitsAt = (date: number) => factsAt(history, date).pastCommits.map(({ id }) => id);

describe("true size", () => {
  test("is the starting size until the first commit", () => {
    expect(sizesAt(1000)).toEqual({ old: 100, quiet: 7 });
    expect(sizesAt(1999)).toEqual({ old: 100, quiet: 7 });
  });

  test("includes every change in a commit from the moment it lands", () => {
    expect(sizesAt(2000)).toMatchObject({ old: 125 });
  });

  test("stops at zero when more is removed than there is", () => {
    expect(sizesAt(3000)).toMatchObject({ old: 0 });
  });

  test("grows from zero after that, not from the shortfall", () => {
    expect(sizesAt(6000)).toMatchObject({ old: 5 });
  });

  test("allows for lines added and removed in the same commit", () => {
    const swap = { ...history, events: [commit("c1", 2000, "quiet", [0, 20], [20, 0])] };
    expect(factsAt(swap, 2000).trueSizes.get("quiet")).toBe(7);
  });

  test("covers a repo only once it is created", () => {
    expect(sizesAt(3999)).not.toHaveProperty("new");
    expect(sizesAt(4000)).toMatchObject({ new: 0 });
    expect(sizesAt(5000)).toMatchObject({ new: 40 });
  });
});

describe("past commits", () => {
  test("are those that have landed, in order", () => {
    expect(commitsAt(1000)).toEqual([]);
    expect(commitsAt(2000)).toEqual(["c1"]);
    expect(commitsAt(5999)).toEqual(["c1", "c2", "c3"]);
  });

  test("include all commits at the same moment", () => {
    expect(commitsAt(6000)).toEqual(["c1", "c2", "c3", "c4", "c5"]);
  });
});

test("the order dates are visited in makes no difference", () => {
  const dates = [1000, 2000, 3000, 4500, 5000, 6000, 7000, 9000];
  const forwards = dates.map((date) => factsAt(history, date));
  const fresh = structuredClone(history);
  const backwards = dates.toReversed().map((date) => factsAt(fresh, date));
  expect(backwards.toReversed()).toEqual(forwards);
});

test("dates outside the history give the facts at its nearest end", () => {
  expect(factsAt(history, 0)).toEqual(factsAt(history, 1000));
  expect(factsAt(history, 99_999)).toEqual(factsAt(history, 9000));
});

test("changing the returned facts doesn't affect later calls", () => {
  factsAt(history, 9000).pastCommits.length = 0;
  factsAt(history, 9000).trueSizes.clear();
  expect(commitsAt(9000)).toHaveLength(6);
  expect(sizesAt(9000)).toEqual({ old: 5, new: 42, quiet: 7 });
});

describe("the nearest commit dates", () => {
  test("are strictly after or before a date", () => {
    expect(commitDateAfter(history, 1000)).toBe(2000);
    expect(commitDateAfter(history, 2000)).toBe(3000);
    expect(commitDateAfter(history, 2001)).toBe(3000);
    expect(commitDateBefore(history, 3000)).toBe(2000);
    expect(commitDateBefore(history, 3001)).toBe(3000);
  });

  test("treat commits at the same moment as one", () => {
    expect(commitDateAfter(history, 5000)).toBe(6000);
    expect(commitDateAfter(history, 6000)).toBe(7000);
    expect(commitDateBefore(history, 7000)).toBe(6000);
    expect(commitDateBefore(history, 6000)).toBe(5000);
  });

  test("don't exist past the first and last commits", () => {
    expect(commitDateBefore(history, 2000)).toBeUndefined();
    expect(commitDateAfter(history, 7000)).toBeUndefined();
  });
});
