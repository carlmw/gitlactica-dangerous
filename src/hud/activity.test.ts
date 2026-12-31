import { expect, test } from "vitest";
import { datasets } from "../history/datasets";
import { DAY, HOUR } from "../settings";
import { busiestPeriod, commitCounts, describeActivity } from "./activity";

const small = datasets.small.create();

test("counts the commits in equal periods of the history", () => {
  // Counted by hand from src/history/small.ts, a day at a time.
  expect(commitCounts(small, 14)).toEqual([4, 4, 2, 2, 4, 1, 0, 3, 6, 5, 3, 3, 1, 1]);
});

test("a commit at the very end is in the last period", () => {
  const event = small.events[0]!;
  const history = { ...small, events: [{ ...event, time: small.start }, { ...event, time: small.end }] };
  expect(commitCounts(history, 3)).toEqual([1, 0, 1]);
});

test("every commit in the stress dataset is counted once", () => {
  const stress = datasets.stress.create();
  const counts = commitCounts(stress, 180);
  expect(counts).toHaveLength(180);
  expect(counts.reduce((sum, count) => sum + count)).toBe(stress.events.length);
});

test("finds the busiest period", () => {
  expect(busiestPeriod(small, commitCounts(small, 14))).toEqual({
    start: small.start + 8 * DAY,
    commits: 6,
  });
  expect(busiestPeriod(small, commitCounts(small, 28))).toMatchObject({
    start: small.start + 9 * DAY + 12 * HOUR,
  });
  expect(busiestPeriod({ ...small, events: [] }, [0, 0])).toBeNull();
});

test("describes the chart in words", () => {
  expect(describeActivity(small, commitCounts(small, 28))).toBe(
    "Chart of 39 commits over 14 days. The busiest 12 hours started on Wed 11 Mar 2026, 12:00 UTC, with 5 commits.",
  );
  expect(describeActivity({ ...small, events: [] }, [0, 0])).toBe("There are no commits.");
});
