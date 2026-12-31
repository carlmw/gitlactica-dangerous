import { expect, test } from "vitest";
import type { Vector } from "../galaxy/layout";
import { isBehindPlanet } from "./isBehindPlanet";

test("something is behind a planet only when the planet is in the way", () => {
  const camera: Vector = [0, 0, 20];
  const planets = [{ position: [0, 0, 0] as Vector, radius: 2 }];
  expect(isBehindPlanet([0, 0, -5], camera, planets)).toBe(true);
  expect(isBehindPlanet([0, 0, 5], camera, planets)).toBe(false);
  expect(isBehindPlanet([6, 0, -5], camera, planets)).toBe(false);
  // Beyond the camera, on the same line.
  expect(isBehindPlanet([0, 0, 30], camera, planets)).toBe(false);
  // A planet's own centre is inside it, not behind it.
  expect(isBehindPlanet([0, 0, 0], camera, planets)).toBe(false);
});
