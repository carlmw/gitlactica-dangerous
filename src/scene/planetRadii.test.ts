import { expect, test } from "vitest";
import type { Planet } from "../galaxy/schedule";
import { datasets } from "../history/datasets";
import { settings } from "../settings";
import { createPlanetRadii } from "./planetRadii";

const [api] = datasets.small.create().repos;
const planet = (radius: number): Planet => ({ repo: api!, position: [0, 0, 0], trueSize: 1, radius });
const { blendSeconds } = settings.ships;

test("a new schedule eases planets to their new radius, and going to a date changes it at once", () => {
  const radii = createPlanetRadii();
  const [slow, fast] = [{}, {}];
  radii.update([planet(1)], slow, 0.016);
  expect(radii.get("api")).toBe(1);
  radii.update([planet(2)], slow, 0.016);
  expect(radii.get("api")).toBe(2);
  radii.update([planet(3)], fast, 0.016);
  expect(radii.get("api")).toBe(2);
  radii.update([planet(3)], fast, blendSeconds / 2);
  expect(radii.get("api")).toBeCloseTo(2.5);
  radii.update([planet(3)], fast, blendSeconds / 2);
  expect(radii.get("api")).toBe(3);
  expect(radii.drawn([planet(9)])).toEqual([planet(3)]);
  radii.update([], fast, 0.016);
  expect(radii.get("api")).toBeUndefined();
  expect(radii.drawn([planet(9)])).toEqual([planet(9)]);
});
