import { expect, test } from "vitest";
import { HOUR } from "../settings";
import { formatDate, sliderDate, sliderPlace, sliderSteps } from "./dates";

const start = Date.UTC(2026, 2, 2);

test("dates are shown in UTC", () => {
  expect(formatDate(start + 13.5 * HOUR)).toBe("Mon 2 Mar 2026, 13:30 UTC");
  expect(formatDate(start)).toBe("Mon 2 Mar 2026, 00:00 UTC");
});

test("the slider covers the whole history in hours", () => {
  const history = { start, end: start + 48 * HOUR };
  expect(sliderSteps(history)).toBe(48);
  expect(sliderDate(history, 0)).toBe(history.start);
  expect(sliderDate(history, 7)).toBe(start + 7 * HOUR);
  expect(sliderDate(history, 48)).toBe(history.end);
  expect(sliderPlace(history, start + 7.4 * HOUR)).toBe(7);
});

test("the slider reaches the end when it isn't a whole number of hours", () => {
  const history = { start, end: start + 2.5 * HOUR };
  expect(sliderSteps(history)).toBe(3);
  expect(sliderDate(history, 3)).toBe(history.end);
  expect(sliderPlace(history, history.end)).toBe(3);
});
