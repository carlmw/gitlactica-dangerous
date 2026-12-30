import { describe, expect, test } from "vitest";
import { createTimeMap, dateAtTime, isSkippingAtTime, timeAtDate } from "./timeMap";

// 100 to 200 in 10 s, 200 to 1200 skipped in 2 s, then 1200 to 1300 in 10 s.
const map = createTimeMap(100, [
  { toDate: 200, seconds: 10 },
  { toDate: 1200, seconds: 2, isSkipped: true },
  { toDate: 1300, seconds: 10 },
]);

test("the date moves through each stretch at that stretch's own pace", () => {
  expect(map.duration).toBe(22);
  expect([0, 5, 10, 11, 12, 17, 22].map((time) => dateAtTime(map, time))).toEqual([
    100, 150, 200, 700, 1200, 1250, 1300,
  ]);
});

test("each date has a time", () => {
  expect([100, 150, 200, 700, 1200, 1250, 1300].map((date) => timeAtDate(map, date))).toEqual([
    0, 5, 10, 11, 12, 17, 22,
  ]);
});

test("times and dates outside the map go to its nearest end", () => {
  expect(dateAtTime(map, -1)).toBe(100);
  expect(dateAtTime(map, 99)).toBe(1300);
  expect(timeAtDate(map, 0)).toBe(0);
  expect(timeAtDate(map, 9999)).toBe(22);
});

test("knows which times are in a skipped stretch", () => {
  expect([0, 9.9, 10, 11, 12, 22].map((time) => isSkippingAtTime(map, time))).toEqual([
    false, false, true, true, false, false,
  ]);
});

test("dates are whole milliseconds", () => {
  expect(dateAtTime(map, 0.26)).toBe(103);
});

describe("when the date stops", () => {
  const stopping = createTimeMap(100, [
    { toDate: 100, seconds: 1 },
    { toDate: 200, seconds: 10 },
    { toDate: 200, seconds: 5 },
    { toDate: 300, seconds: 10 },
    { toDate: 300, seconds: 4 },
  ]);

  test("many times share one date", () => {
    expect([0, 0.5, 1, 11, 14, 16, 26, 28, 30].map((time) => dateAtTime(stopping, time))).toEqual([
      100, 100, 100, 200, 200, 200, 300, 300, 300,
    ]);
  });

  test("the date's time is the first of them", () => {
    expect([100, 200, 300].map((date) => timeAtDate(stopping, date))).toEqual([0, 11, 26]);
  });
});

test("a map with no stretches stays at its start", () => {
  const empty = createTimeMap(100, []);
  expect(empty.duration).toBe(0);
  expect(dateAtTime(empty, 3)).toBe(100);
  expect(timeAtDate(empty, 500)).toBe(0);
  expect(isSkippingAtTime(empty, 0)).toBe(false);
});

test("stretches that would make the date jump or go backwards are refused", () => {
  expect(() => createTimeMap(100, [{ toDate: 99, seconds: 1 }])).toThrow(RangeError);
  expect(() => createTimeMap(100, [{ toDate: 101, seconds: 0 }])).toThrow(RangeError);
  expect(() => createTimeMap(100, [{ toDate: 101, seconds: NaN }])).toThrow(RangeError);
});
