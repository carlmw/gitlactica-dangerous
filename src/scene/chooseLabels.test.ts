import { expect, test } from "vitest";
import type { Vector } from "../galaxy/layout";
import { settings } from "../settings";
import { type Candidate, chooseLabels, isBehindPlanet } from "./chooseLabels";

const { keep, mostPlanets, mostShips, shipDistance, top } = settings.labels;
const screen = { width: 1200, height: 800 };
const none = new Set<string>();

const planet = (id: string, changes: Partial<Candidate> = {}): Candidate => ({
  id,
  kind: "planet",
  x: 600,
  y: 400,
  width: 100,
  distance: 50,
  isPicked: false,
  ...changes,
});
const ship = (id: string, changes: Partial<Candidate> = {}) =>
  planet(id, { kind: "ship", distance: 20, ...changes });

/** Things in a grid, with room between their labels. */
const spreadOut = (count: number, make: typeof planet) =>
  Array.from({ length: count }, (_, i) =>
    make(`${i}`, { x: 100 + (i % 8) * 130, y: 150 + Math.floor(i / 8) * 40, distance: 20 + i * 0.1 }),
  );

test("things well apart are all labelled", () => {
  const chosen = chooseLabels([planet("a", { x: 200 }), ship("b", { x: 800 })], none, screen);
  expect(chosen).toEqual(new Set(["a", "b"]));
});

test("where labels would overlap, the closer thing has one", () => {
  const near = planet("near", { distance: 30, x: 640 });
  expect(chooseLabels([planet("far"), near], none, screen)).toEqual(new Set(["near"]));
});

test("what the camera is on comes first, however far away it is", () => {
  const picked = ship("picked", { distance: 500, isPicked: true });
  expect(chooseLabels([planet("near", { distance: 1 }), picked], none, screen)).toEqual(
    new Set(["picked"]),
  );
});

test("there are only so many labels, for the closest things", () => {
  const planets = chooseLabels(spreadOut(40, planet), none, screen);
  expect(planets.size).toBe(mostPlanets);
  expect(planets.has("0")).toBe(true);
  expect(planets.has("39")).toBe(false);
  expect(chooseLabels(spreadOut(40, ship), none, screen).size).toBe(mostShips);
});

test("ships far away have no label", () => {
  const far = ship("far", { distance: shipDistance + 1 });
  expect(chooseLabels([far], none, screen)).toEqual(none);
});

test("things off the screen or under the controls have no label", () => {
  const candidates = [
    planet("left", { x: -200 }),
    planet("right", { x: screen.width + 200 }),
    planet("top", { y: top - 30 }),
    planet("bottom", { y: screen.height - 40 }),
  ];
  expect(chooseLabels(candidates, none, screen)).toEqual(none);
});

test("a label isn't lost to something only slightly closer", () => {
  const [a, b] = [planet("a", { distance: 50 }), planet("b", { distance: 49, x: 620 })];
  expect(chooseLabels([a, b], none, screen)).toEqual(new Set(["b"]));
  expect(chooseLabels([a, b], new Set(["a"]), screen)).toEqual(new Set(["a"]));
  const muchCloser = { ...b, distance: 50 * (1 - keep) - 1 };
  expect(chooseLabels([a, muchCloser], new Set(["a"]), screen)).toEqual(new Set(["b"]));
});

test("the order things are listed in makes no difference", () => {
  const candidates = [planet("a"), planet("b"), planet("c", { x: 630 })];
  expect(chooseLabels(candidates, none, screen)).toEqual(
    chooseLabels([...candidates].reverse(), none, screen),
  );
});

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
