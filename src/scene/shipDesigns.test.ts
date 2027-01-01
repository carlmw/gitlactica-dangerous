import { Box3, Vector3 } from "three";
import { expect, test } from "vitest";
import { createShipDesigns, finishes } from "./shipDesigns";

const designs = createShipDesigns();
const sizeOf = (kind: keyof typeof designs) => {
  designs[kind].hull.computeBoundingBox();
  return designs[kind].hull.boundingBox as Box3;
};

test.each(["human", "bot"] as const)("a %s ship is 1 long with its middle at 0, as clicking and labels expect", (kind) => {
  const { min, max } = sizeOf(kind);
  expect(max.z).toBeCloseTo(0.5, 2);
  expect(min.z).toBeCloseTo(-0.5, 1);
  // It is the same on both sides.
  expect(max.x).toBeCloseTo(-min.x);
  expect(max.x).toBeLessThan(0.5);
  expect(Math.max(max.y, -min.y)).toBeLessThan(0.5);
});

test.each(["human", "bot"] as const)("a %s ship has painted and lit parts, and every corner has a finish and a direction", (kind) => {
  const { position, normal, finish } = designs[kind].hull.attributes;
  const used = new Set(finish!.array);
  expect([...used].sort()).toEqual(Object.values(finishes).sort());
  expect(finish!.count).toBe(position!.count);
  for (let i = 0; i < normal!.count; i++) {
    expect(new Vector3().fromBufferAttribute(normal!, i).length()).toBeCloseTo(1);
  }
});

test.each(["human", "bot"] as const)("a %s ship's engines are at its back", (kind) => {
  const { min } = sizeOf(kind);
  expect(designs[kind].engines.length).toBeGreaterThan(0);
  for (const { at } of designs[kind].engines) expect(at[2] - min.z).toBeLessThan(0.05);
});

test("bots have a different outline: blunter, with one engine and no wings", () => {
  const [human, bot] = [sizeOf("human"), sizeOf("bot")];
  const flatness = ({ min, max }: Box3) => (max.x - min.x) / (max.y - min.y);
  expect(flatness(human)).toBeGreaterThan(2);
  expect(flatness(bot)).toBeCloseTo(1);
  expect(designs.bot.engines).toHaveLength(1);
  expect(designs.human.engines).toHaveLength(2);
});
