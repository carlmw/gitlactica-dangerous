import { expect, test } from "vitest";
import { settings } from "../settings";
import { createCloudDrift } from "./cloudDrift";

const { blendSeconds } = settings.ships;

test("clouds are in the same place at the same moment, however it was reached", () => {
  const schedule = {};
  const [played, jumped] = [createCloudDrift(), createCloudDrift()];
  for (let time = 0; time <= 60; time++) played(time, schedule, 1);
  expect(jumped(60, schedule, 0)).toBe(played(60, schedule, 1));
  expect(played(0, schedule, 1)).toBe(jumped(0, schedule, 1));
});

test("clouds stay still while paused", () => {
  const drift = createCloudDrift();
  const schedule = {};
  expect(drift(30, schedule, 1)).toBe(drift(30, schedule, 1));
});

test("clouds move smoothly to their new place when a setting changes", () => {
  const drift = createCloudDrift();
  const [slow, fast] = [{}, {}];
  const before = drift(200, slow, 0.016);
  expect(drift(20, fast, 0.016)).toBe(before);
  const halfway = drift(20, fast, blendSeconds / 2);
  expect(halfway).toBeLessThan(before);
  const after = drift(20, fast, blendSeconds / 2);
  expect(after).toBeLessThan(halfway);
  expect(after).toBe(createCloudDrift()(20, fast, 0));
});
