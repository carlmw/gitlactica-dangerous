import { BoxGeometry, BufferAttribute, type InstancedMesh, Matrix4, Quaternion, Vector3 } from "three";
import { expect, test } from "vitest";
import { buildSchedule, galaxyAt } from "../galaxy/schedule";
import type { Ship } from "../galaxy/ships";
import { datasets } from "../history/datasets";
import type { Person } from "../history/types";
import { HOUR, settings } from "../settings";
import { createShipLook } from "./shipLook";
import { createShipPoses, type ShipPose } from "./shipPoses";

const ada: Person = { id: "ada", name: "Ada", login: null, kind: "human" };
const robot: Person = { id: "robot", name: "Robot", login: null, kind: "bot" };
const people = [ada, robot];
const shipOf = (person: Person, changes: Partial<Ship> = {}): Ship => ({
  person, position: [0, 0, 0], direction: [0, 0, 1], up: [0, 1, 0], phase: "orbit", progress: 0, repoId: "api", headingFor: null, jump: null, mayFlash: true, visit: null,
  ...changes,
});
const posesOf = (ships: Ship[]) =>
  new Map<string, ShipPose>(ships.map(({ person, position }) => [
    person.id, { position: new Vector3(...position), quaternion: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 1) },
  ]));
const bright = () => 1;

type Look = ReturnType<typeof createShipLook>;
/** Every copy that is drawn, by the name of its mesh. */
function drawnBy(look: Look) {
  const drawn: Record<string, { place: Vector3; size: Vector3 }[]> = {};
  for (const child of look.group.children) {
    const mesh = child as InstancedMesh;
    const copies = (drawn[mesh.name] ??= []);
    for (let i = 0; i < mesh.count; i++) {
      const matrix = new Matrix4();
      mesh.getMatrixAt(i, matrix);
      const [place, size] = [new Vector3(), new Vector3()];
      matrix.decompose(place, new Quaternion(), size);
      if (matrix.getMaxScaleOnAxis() > 0) copies.push({ place, size });
    }
  }
  return drawn;
}

test("a hull is drawn exactly where its ship is, and nowhere once the ship has gone", () => {
  const look = createShipLook(people, "high");
  const ships = [shipOf(robot, { position: [4, 5, 6] }), shipOf(ada, { position: [1, 2, 3] })];
  look.draw(ships, posesOf(ships), bright, 0);
  const places = drawnBy(look).hulls!.map(({ place }) => place.toArray());
  expect(places).toEqual([[1, 2, 3], [4, 5, 6]]);
  look.draw([], new Map(), bright, 1);
  expect(Object.values(drawnBy(look)).flat()).toEqual([]);
});

test("another model can take a design's place, and is drawn in the same places", () => {
  const box = (engines: [number, number, number][]) => {
    const hull = new BoxGeometry(0.2, 0.2, 1);
    hull.setAttribute("finish", new BufferAttribute(new Float32Array(hull.attributes.position!.count), 1));
    return { hull, engines: engines.map((at) => ({ at, radius: 0.1 })) };
  };
  const other = createShipLook(people, "high", { human: box([[0, 0, -0.5]]), bot: box([]) });
  const own = createShipLook(people, "high");
  const ships = [shipOf(ada, { position: [1, 2, 3], phase: "jump", progress: 0.3 }), shipOf(robot)];
  for (const look of [own, other]) look.draw(ships, posesOf(ships), bright, 2);
  expect(drawnBy(other).hulls).toEqual(drawnBy(own).hulls);
  expect(drawnBy(other).plumes).toHaveLength(1);
});

test("plumes come out of the back of the ship, and are longest for a jump", () => {
  const look = createShipLook(people, "high");
  const plume = (changes: Partial<Ship>) => {
    const ships = [shipOf(robot, changes)];
    const poses = posesOf(ships);
    look.draw(ships, poses, bright, 0);
    const [{ place, size }] = drawnBy(look).plumes as [{ place: Vector3; size: Vector3 }];
    const behind = place.applyQuaternion(poses.get("robot")!.quaternion.clone().invert());
    return { end: behind.z, length: size.z };
  };
  const [orbit, leaving] = [plume({}), plume({ phase: "leave", progress: 1 })];
  for (const { end, length } of [orbit, leaving]) {
    expect(end + length).toBeCloseTo(-settings.ships.length / 2);
  }
  expect(leaving.length).toBeGreaterThan(orbit.length * 2);
});

test("a streak and a flash only show for a jump", () => {
  const look = createShipLook(people, "high");
  const during = (changes: Partial<Ship>) => {
    const ships = [shipOf(ada, changes)];
    look.draw(ships, posesOf(ships), bright, 0);
    const { streaks, rings } = drawnBy(look);
    return [streaks!.length, rings!.length];
  };
  expect(during({})).toEqual([0, 0]);
  expect(during({ phase: "leave", progress: 0.95 })).toEqual([0, 1]);
  expect(during({ phase: "jump", progress: 0.05 })).toEqual([1, 1]);
  expect(during({ phase: "jump", progress: 0.5 })).toEqual([1, 0]);
  expect(during({ phase: "enter", progress: 0.05 })).toEqual([0, 1]);
});

test("a jump doesn't flash when it mustn't, or for people who ask for less motion", () => {
  const look = createShipLook(people, "high");
  const during = (changes: Partial<Ship>, isCalm: boolean) => {
    const ships = [shipOf(ada, { phase: "jump", ...changes })];
    look.draw(ships, posesOf(ships), bright, 0, isCalm);
    const { streaks, rings, hulls } = drawnBy(look);
    return [streaks!.length, rings!.length, hulls!.length > 0];
  };
  expect(during({ progress: 0.05, mayFlash: false }, false)).toEqual([1, 0, true]);
  for (const progress of [0, 0.05, 0.5, 0.95]) expect(during({ progress }, true)).toEqual([0, 0, true]);
});

test("low quality has every effect, with fewer sparks", () => {
  const ships = [shipOf(ada, { phase: "jump", progress: 0.1 }), shipOf(robot)];
  const [high, low] = (["high", "low"] as const).map((quality) => {
    const look = createShipLook(people, quality);
    look.draw(ships, posesOf(ships), bright, 3);
    return drawnBy(look);
  }) as [ReturnType<typeof drawnBy>, ReturnType<typeof drawnBy>];
  expect(low.sparks!.length).toBeGreaterThan(0);
  expect(low.sparks!.length).toBeLessThan(high.sparks!.length);
  expect({ ...low, sparks: [] }).toEqual({ ...high, sparks: [] });
});

test("a moment looks the same however it is reached", () => {
  const look = createShipLook(people, "high");
  const ships = [shipOf(ada, { phase: "leave", progress: 0.4 }), shipOf(robot)];
  const draw = (time: number) => {
    look.draw(ships, posesOf(ships), bright, time);
    return drawnBy(look);
  };
  const first = draw(7.3);
  expect(draw(9.1)).not.toEqual(first);
  expect(draw(7.3)).toEqual(first);
});

test("ships on the stress dataset are quick enough to work out every frame", () => {
  const stress = datasets.stress.create();
  const schedule = buildSchedule(stress, { speed: 6 * HOUR, skipsQuiet: true });
  const update = createShipPoses(schedule.positions);
  const look = createShipLook(stress.people, "high");
  const frames = 1000;
  let spent = 0;
  for (let i = 0; i < frames; i++) {
    const time = (i / frames) * schedule.duration;
    const { ships } = galaxyAt(schedule, time);
    const poses = update(ships, schedule, 0.016);
    const start = performance.now();
    look.draw(ships, poses, bright, time);
    spent += performance.now() - start;
  }
  console.info(`ships on stress: ${(spent / frames).toFixed(3)} ms a frame`);
  expect(spent / frames).toBeLessThan(2);
});
