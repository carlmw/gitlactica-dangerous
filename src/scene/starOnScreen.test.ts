import { PerspectiveCamera } from "three";
import { expect, test } from "vitest";
import { starOnScreen } from "./starOnScreen";

function cameraAt(x: number, y: number, z: number, lookAt: [number, number, number]) {
  const camera = new PerspectiveCamera(50, 2, 0.1, 1000);
  camera.position.set(x, y, z);
  camera.lookAt(...lookAt);
  camera.updateMatrixWorld();
  return camera;
}

test("a star that is looked at is in the middle of the screen, at full brightness", () => {
  const { x, y, brightness } = starOnScreen(cameraAt(0, 0, 60, [0, 0, 0]), []);
  expect(x).toBeCloseTo(0.5);
  expect(y).toBeCloseTo(0.5);
  expect(brightness).toBe(1);
});

test("x goes across and y goes down", () => {
  const { x, y } = starOnScreen(cameraAt(0, 0, 60, [-10, -10, 0]), []);
  expect(x).toBeGreaterThan(0.5);
  expect(y).toBeLessThan(0.5);
});

test("there is no flare from a star behind the camera, off the screen or behind a planet", () => {
  expect(starOnScreen(cameraAt(0, 0, 60, [0, 0, 100]), []).brightness).toBe(0);
  expect(starOnScreen(cameraAt(0, 0, 60, [100, 0, 0]), []).brightness).toBe(0);
  const planet = { position: [0, 0, 50] as [number, number, number], radius: 3 };
  expect(starOnScreen(cameraAt(0, 0, 60, [0, 0, 0]), [planet]).brightness).toBe(0);
});
