import { describe, expect, test } from "vitest";
import type { Repo } from "../history/types";
import { settings } from "../settings";
import { layoutPlanets, systemRadius, type Vector } from "./layout";

function repo(id: string, createdAt: number): Repo {
  return { id, name: `acme/${id}`, createdAt, language: null, linesAtStart: 0 };
}

const manyRepos = Array.from({ length: 1500 }, (_, i) => repo(`repo-${i}`, i * 1000));

function closestPair(positions: Iterable<Vector>) {
  const all = [...positions];
  let closest = Infinity;
  all.forEach(([x, y, z], i) => {
    for (const [x2, y2, z2] of all.slice(i + 1)) {
      closest = Math.min(closest, Math.hypot(x - x2, y - y2, z - z2));
    }
  });
  return closest;
}

test("every repo has a position", () => {
  const positions = layoutPlanets(manyRepos);
  expect([...positions.keys()].sort()).toEqual(manyRepos.map(({ id }) => id).sort());
  expect([...positions.values()].flat().every(Number.isFinite)).toBe(true);
});

test("there is room for orbits around planets of the maximum radius", () => {
  expect(systemRadius).toBe(settings.planet.maxRadius + settings.layout.orbitRoom);
  expect(closestPair(layoutPlanets(manyRepos).values())).toBeGreaterThan(2 * systemRadius);
});

test("the centre is left clear", () => {
  const fromCentre = [...layoutPlanets(manyRepos).values()].map(([x, , z]) => Math.hypot(x, z));
  expect(Math.min(...fromCentre)).toBeGreaterThan(systemRadius);
});

describe("adding repos", () => {
  test("a newer repo moves none of the others", () => {
    for (let count = 0; count < 60; count++) {
      const before = layoutPlanets(manyRepos.slice(0, count));
      const after = layoutPlanets(manyRepos.slice(0, count + 1));
      expect(after.size).toBe(count + 1);
      for (const [id, position] of before) expect(after.get(id)).toEqual(position);
    }
  });

  test("a repo created at the same moment as the newest doesn't move older ones", () => {
    const before = layoutPlanets([repo("m", 1), repo("n", 2)]);
    const after = layoutPlanets([repo("m", 1), repo("n", 2), repo("a", 2)]);
    expect(after.get("m")).toEqual(before.get("m"));
  });
});

test("the order repos are listed in makes no difference, even when created together", () => {
  const repos = ["d", "a", "c", "b"].map((id) => repo(id, 5));
  expect(layoutPlanets(repos.toReversed())).toEqual(layoutPlanets(repos));
});

test("position depends on the id as well as the order", () => {
  const [first] = layoutPlanets([repo("a", 1)]).values();
  const [second] = layoutPlanets([repo("b", 1)]).values();
  expect(first).not.toEqual(second);
});
