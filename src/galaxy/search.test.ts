import { expect, test } from "vitest";
import { countUpTo, countWhere } from "./search";

test("counts the times up to and including one, with repeats", () => {
  const times = [2, 4, 4, 4, 7];
  expect([1, 2, 3, 4, 6, 7, 8].map((time) => countUpTo(times, time))).toEqual([0, 1, 1, 4, 4, 5, 5]);
  expect(countUpTo([], 3)).toBe(0);
});

test("can use an item's place in the list", () => {
  expect(countWhere(["a", "b", "c", "d"], (_, index) => index < 3)).toBe(3);
});
