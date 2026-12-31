import { PerspectiveCamera, Vector3 } from "three";
import { expect, test } from "vitest";
import type { Vector } from "../galaxy/layout";
import { settings } from "../settings";
import { pickShip } from "./pickShip";

// A camera 20 away from the middle of a 1000 by 1000 picture.
const camera = new PerspectiveCamera(90, 1);
camera.position.set(0, 0, 20);
camera.lookAt(0, 0, 0);
camera.updateMatrixWorld();
const size = { width: 1000, height: 1000 };
/** At the middle's distance, this many pixels make one unit. */
const PIXELS = 25;

const ship = (id: string, position: Vector) => [id, { position: new Vector3(...position) }] as const;
const planet = (position: Vector, radius: number) => ({ position, radius });
const pick = (x: number, y: number, ships: ReturnType<typeof ship>[], planets: ReturnType<typeof planet>[] = []) =>
  pickShip({ x: (x * PIXELS) / 500, y: (y * PIXELS) / 500 }, new Map(ships), planets, camera, size);

const near = (settings.camera.shipClickPixels - 1) / PIXELS;
const far = (settings.camera.shipClickPixels + 1) / PIXELS;

test("a press near a ship picks it, and one further away doesn't", () => {
  const ships = [ship("ada", [5, 5, 0])];
  expect(pick(5, 5, ships)).toBe("ada");
  expect(pick(5 + near, 5, ships)).toBe("ada");
  expect(pick(5, 5 - near, ships)).toBe("ada");
  expect(pick(5 + far, 5, ships)).toBeNull();
  expect(pick(5, 5, [])).toBeNull();
});

test("the nearest ship to the press wins", () => {
  const ships = [ship("ada", [0, 0, 0]), ship("tom", [0.5, 0, 0])];
  expect(pick(0.1, 0, ships)).toBe("ada");
  expect(pick(0.4, 0, ships)).toBe("tom");
});

test("near a ship but on a planet, the planet wins", () => {
  const planets = [planet([0, 0, 0], 3)];
  expect(pick(2.8, 0, [ship("ada", [3.4, 0, 0])], planets)).toBeNull();
  expect(pick(3.3, 0, [ship("ada", [3.8, 0, 0])], planets)).toBe("ada");
});

test("a press right on a ship in front of a planet picks the ship", () => {
  const planets = [planet([0, 0, 0], 3)];
  const ships = [ship("ada", [0, 0, 4])];
  expect(pick(0, 0, ships, planets)).toBe("ada");
  expect(pick(1, 0, ships, planets)).toBeNull();
});

test("a ship behind a planet or behind the camera can't be picked", () => {
  expect(pick(0, 0, [ship("ada", [0, 0, -4])], [planet([0, 0, 0], 3)])).toBeNull();
  expect(pick(0, 0, [ship("ada", [0, 0, 40])])).toBeNull();
});
