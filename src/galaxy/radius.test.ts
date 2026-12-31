import { expect, test } from "vitest";
import { settings } from "../settings";
import { drawnRadius } from "./radius";

const { minRadius, maxRadius } = settings.planet;

test("empty and tiny repos have the minimum radius", () => {
  expect(drawnRadius(0)).toBe(minRadius);
  expect(drawnRadius(10)).toBe(minRadius);
});

test("huge repos have the maximum radius", () => {
  expect(drawnRadius(1_000_000)).toBeCloseTo(maxRadius);
  expect(drawnRadius(5e9)).toBe(maxRadius);
});

test("each tenfold increase in lines adds the same amount", () => {
  const radii = [10, 100, 1000, 10_000, 100_000, 1_000_000].map(drawnRadius);
  const fifth = (maxRadius - minRadius) / 5;
  radii.forEach((radius, i) => expect(radius).toBeCloseTo(minRadius + i * fifth));
});
