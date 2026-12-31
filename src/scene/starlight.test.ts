import { expect, test } from "vitest";
import { layoutPlanets, systemRadius, type Vector } from "../galaxy/layout";
import { datasets } from "../history/datasets";
import { settings } from "../settings";
import { STAR, starlightAt } from "./starlight";

const planet = (position: Vector, radius = 3) => ({ position, radius });

test("all of the star's light reaches a point with nothing in the way", () => {
  expect(starlightAt([40, 0, 0], [])).toBe(1);
  expect(starlightAt([40, 0, 0], [planet([20, 15, 0])])).toBe(1);
});

test("none reaches a ship close behind a large planet", () => {
  expect(starlightAt([34, 0, 0], [planet([30, 0, 0])])).toBe(0);
});

test("planets on the far side of the point or the star don't block it", () => {
  expect(starlightAt([26, 0, 0], [planet([30, 0, 0])])).toBe(1);
  expect(starlightAt([26, 0, 0], [planet([-30, 0, 0])])).toBe(1);
});

test("a planet much smaller than the star looks hides only part of it", () => {
  const light = starlightAt([12, 0, 0], [planet([10, 0, 0], 0.1)]);
  expect(light).toBeGreaterThan(0.5);
  expect(light).toBeLessThan(1);
});

test("the light fades smoothly as a ship goes behind a planet", () => {
  let previous = 1;
  for (let height = 6; height >= 0; height -= 0.05) {
    const light = starlightAt([34, height, 0], [planet([30, 0, 0])]);
    expect(light).toBeLessThanOrEqual(previous);
    expect(previous - light).toBeLessThan(0.15);
    previous = light;
  }
  expect(previous).toBe(0);
});

test("the star is clear of every planet's space", () => {
  for (const { create } of Object.values(datasets)) {
    for (const position of layoutPlanets(create().repos).values()) {
      const distance = Math.hypot(...position.map((value, axis) => value - STAR[axis]!));
      expect(distance).toBeGreaterThan(systemRadius + settings.star.radius);
    }
  }
});
