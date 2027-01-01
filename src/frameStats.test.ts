import { expect, test } from "vitest";
import { frameStats } from "./frameStats";

test("steady frames", () => {
  const stats = frameStats([0, 20, 40, 60, 80, 100]);
  expect(stats).toEqual({ fps: 50, median: 20, p95: 20, p99: 20 });
});

test("a few slow frames show in the percentiles and the average", () => {
  const timestamps = [1000];
  for (let i = 0; i < 100; i++) timestamps.push(timestamps.at(-1)! + (i % 10 === 0 ? 50 : 10));
  // 90 frames of 10 ms and 10 of 50 ms take 1.4 seconds.
  const { fps, median, p95, p99 } = frameStats(timestamps)!;
  expect(fps).toBeCloseTo(100 / 1.4);
  expect([median, p95, p99]).toEqual([10, 50, 50]);
});

test("too few frames to say", () => {
  expect(frameStats([5])).toBeNull();
});
