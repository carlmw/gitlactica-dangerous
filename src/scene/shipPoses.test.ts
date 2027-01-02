import { Quaternion, Vector3 } from "three";
import { expect, test } from "vitest";
import type { Vector } from "../galaxy/layout";
import type { Ship } from "../galaxy/ships";
import { settings } from "../settings";
import { createShipPoses, stretchOf } from "./shipPoses";

const ship = (position: Vector, direction: Vector = [0, 0, 1], changes: Partial<Ship> = {}): Ship => ({
  person: { id: "ada", name: "Ada", login: null, kind: "human" },
  position,
  direction,
  up: [0, 1, 0],
  phase: "orbit",
  progress: 0,
  repoId: "api",
  headingFor: null, jump: null,
  mayFlash: true,
  visit: null,
  ...changes,
});
const empty = new Map<string, Vector>();
const slow = {};
const fast = {};
const { blendSeconds } = settings.ships;
const placeOf = (poses: Map<string, { position: Vector3 }>) => poses.get("ada")?.position.toArray();

test("ships are drawn where the schedule puts them, facing where they are going", () => {
  const pose = createShipPoses(empty)([ship([1, 2, 3], [1, 0, 0])], slow, 0.016).get("ada")!;
  expect(pose.position.toArray()).toEqual([1, 2, 3]);
  const nose = new Vector3(0, 0, 1).applyQuaternion(pose.quaternion);
  expect(nose.distanceTo(new Vector3(1, 0, 0))).toBeLessThan(1e-6);
});

test("a new schedule moves ships to their new places over half a second", () => {
  const update = createShipPoses(empty);
  update([ship([0, 0, 0])], slow, 0.016);
  expect(placeOf(update([ship([10, 0, 0])], fast, 0.016))).toEqual([0, 0, 0]);
  expect(placeOf(update([ship([10, 0, 0])], fast, blendSeconds / 2))![0]).toBeCloseTo(5);
  expect(placeOf(update([ship([10, 0, 0])], fast, blendSeconds / 2))).toEqual([10, 0, 0]);
  expect(placeOf(update([ship([11, 0, 0])], fast, 0.016))).toEqual([11, 0, 0]);
});

test("a second change carries on from where the ship is on screen", () => {
  const update = createShipPoses(empty);
  update([ship([0, 0, 0])], slow, 0.016);
  update([ship([10, 0, 0])], fast, 0.016);
  update([ship([10, 0, 0])], fast, blendSeconds / 2);
  expect(placeOf(update([ship([0, 0, 0])], slow, 0.016))![0]).toBeCloseTo(5);
});

test("turns the short way round, even to face the opposite way", () => {
  const update = createShipPoses(empty);
  update([ship([0, 0, 0], [0, 0, 1])], slow, 0.016);
  update([ship([0, 0, 0], [0, 0, -1])], fast, 0.016);
  const { quaternion } = update([ship([0, 0, 0], [0, 0, -1])], fast, blendSeconds / 2).get("ada")!;
  expect(quaternion.angleTo(new Quaternion())).toBeCloseTo(Math.PI / 2);
});

test("going to a date moves ships at once, and so does one that wasn't there before", () => {
  const update = createShipPoses(empty);
  update([ship([0, 0, 0])], slow, 0.016);
  expect(placeOf(update([ship([10, 0, 0])], slow, 0.016))).toEqual([10, 0, 0]);
  update([], slow, 0.016);
  expect(placeOf(update([ship([3, 0, 0])], fast, 0.016))).toEqual([3, 0, 0]);
  expect(update([], fast, 0.016).size).toBe(0);
});

test("a ship that goes out of sight during a move has nowhere to carry on from when it's back", () => {
  const update = createShipPoses(empty);
  update([ship([0, 0, 0])], slow, 0.016);
  update([ship([10, 0, 0])], fast, 0.016);
  update([], fast, 0.016);
  expect(placeOf(update([ship([10, 0, 0])], fast, 0.016))).toEqual([10, 0, 0]);
});

test("a ship goes round a planet that is right in its way", () => {
  const planet = new Vector3(20, 0, 0);
  const update = createShipPoses(new Map([["api", [20, 0, 0]]]));
  update([ship([0, 0, 0])], slow, 0.016);
  update([ship([40, 0, 0])], fast, 0.016);
  let closest = Infinity;
  for (let i = 0; i < 50; i++) {
    const { position } = update([ship([40, 0, 0])], fast, blendSeconds / 50).get("ada")!;
    closest = Math.min(closest, position.distanceTo(planet));
  }
  expect(closest).toBeGreaterThan(settings.planet.maxRadius);
  expect(closest).toBeLessThan(settings.planet.maxRadius * 3);
});

test("ships stretch into a streak during a jump, and only then", () => {
  const during = (progress: number) => stretchOf(ship([0, 0, 0], [0, 0, 1], { phase: "jump", progress }));
  expect(during(0)).toBeCloseTo(1);
  expect(during(0.5)).toBeGreaterThan(3);
  expect(during(1)).toBeCloseTo(1);
  expect(stretchOf(ship([0, 0, 0], [0, 0, 1], { phase: "enter", progress: 0.5 }))).toBe(1);
});
