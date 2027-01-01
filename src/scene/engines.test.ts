import { expect, test } from "vitest";
import type { Phase } from "../galaxy/ships";
import { settings } from "../settings";
import { enginesOf, sparkAt } from "./engines";

const { leaveSeconds, jumpSeconds, enterSeconds } = settings.ships;
const STEP = 0.005;

/** A trip from orbit to orbit, a few milliseconds at a time. */
function trip() {
  const parts: [Phase, number][] = [["orbit", 0.5], ["leave", leaveSeconds], ["jump", jumpSeconds], ["enter", enterSeconds], ["orbit", 0.5]];
  return parts.flatMap(([phase, seconds]) =>
    Array.from({ length: Math.round(seconds / STEP) }, (_, i) =>
      enginesOf({ phase, progress: phase === "orbit" ? 0 : (i * STEP) / seconds })));
}

test("engines are always lit, and work hardest for a jump", () => {
  const states = trip();
  expect(Math.min(...states.map(({ thrust }) => thrust))).toBeGreaterThan(0.1);
  expect(enginesOf({ phase: "jump", progress: 0.5 }).thrust).toBe(1);
  expect(enginesOf({ phase: "orbit", progress: 0 }).thrust).toBeLessThan(0.6);
});

test("nothing about the engines changes suddenly during a trip", () => {
  const states = trip();
  for (const part of ["thrust", "flash", "streak"] as const) {
    states.slice(1).forEach((state, i) => expect(Math.abs(state[part] - states[i]![part])).toBeLessThan(0.05));
  }
});

test("a trip flashes twice, as the jump starts and ends", () => {
  const flashes = trip().map(({ flash }) => flash);
  const peaks = flashes.flatMap((flash, i) =>
    flash > 0.5 && flash > (flashes[i - 1] ?? 0) && flash >= (flashes[i + 1] ?? 0) ? [i * STEP] : []);
  expect(peaks).toHaveLength(2);
  expect(peaks[0]).toBeCloseTo(0.5 + leaveSeconds, 1);
  expect(peaks[1]).toBeCloseTo(0.5 + leaveSeconds + jumpSeconds, 1);
  // Dark in between, so that they are two flashes and not one.
  expect(enginesOf({ phase: "jump", progress: 0.5 }).flash).toBe(0);
});

test("a streak only shows during a jump", () => {
  expect(enginesOf({ phase: "jump", progress: 0.5 }).streak).toBe(1);
  for (const phase of ["orbit", "leave", "enter"] as const) expect(enginesOf({ phase, progress: 0.5 }).streak).toBe(0);
});

test("sparks depend only on the moment, and are spread out behind the engine", () => {
  const at = (time: number) => [0, 1, 2, 3].map((index) => sparkAt(time, index, 4));
  expect(at(12.3)).toEqual(at(12.3));
  for (const time of [0, 0.1, 5000.7]) {
    const sorted = at(time).sort((a, b) => a - b);
    expect(sorted[0]).toBeGreaterThanOrEqual(0);
    expect(sorted[3]).toBeLessThan(1);
    sorted.slice(1).forEach((spark, i) => expect(spark - sorted[i]!).toBeCloseTo(0.25));
  }
  expect(at(0.1)).not.toEqual(at(0));
});
