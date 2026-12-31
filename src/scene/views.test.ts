import { Frustum, Matrix4, PerspectiveCamera, Sphere, Vector3 } from "three";
import { describe, expect, test } from "vitest";
import { layoutPlanets, systemRadius, type Vector } from "../galaxy/layout";
import { type DatasetId, datasets } from "../history/datasets";
import { settings } from "../settings";
import { focusOn, overviewOf, type View, viewBetween } from "./views";

const shapes = [
  ["wide", 16 / 9],
  ["phone", 9 / 19],
] as const;

/** Whether a sphere is completely in shot. */
function canSee(view: View, aspect: number, centre: Vector, radius: number) {
  const camera = new PerspectiveCamera(settings.camera.fieldOfView, aspect, 0.1, 5000);
  camera.position.set(...view.position);
  camera.lookAt(...view.target);
  camera.updateMatrixWorld();
  const frustum = new Frustum().setFromProjectionMatrix(
    new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
  const sphere = new Sphere(new Vector3(...centre), radius);
  return frustum.planes.every((plane) => plane.distanceToPoint(sphere.center) >= radius);
}

describe.each(shapes)("on a %s screen", (_name, aspect) => {
  test.each<DatasetId>(["small", "typical", "stress"])("the overview shows all of %s", (id) => {
    const positions = [...layoutPlanets(datasets[id].create().repos).values()];
    const view = overviewOf(positions, aspect);
    for (const position of positions) {
      expect(canSee(view, aspect, position, settings.planet.maxRadius)).toBe(true);
    }
  });

  test("focusing shows the planet and the space its ships use", () => {
    const from: View = { position: [80, 40, 10], target: [0, 0, 0] };
    const view = focusOn([20, 3, -9], from, aspect);
    expect(view.target).toEqual([20, 3, -9]);
    expect(canSee(view, aspect, [20, 3, -9], systemRadius)).toBe(true);
    expect(canSee(view, aspect, [20, 3, -9], systemRadius * 1.5)).toBe(false);
  });
});

test("focusing keeps looking in the same direction", () => {
  const view = focusOn([10, 0, 0], { position: [0, 0, 50], target: [0, 0, 0] }, 2);
  expect(view.position[0]).toBeCloseTo(10);
  expect(view.position[1]).toBeCloseTo(0);
  expect(view.position[2]).toBeGreaterThan(systemRadius);
});

test("an empty galaxy still has an overview", () => {
  const { position, target } = overviewOf([], 1);
  expect([...position, ...target].every(Number.isFinite)).toBe(true);
  expect(position).not.toEqual(target);
});

test("a flight starts and ends exactly at its views, and moves in between", () => {
  const from: View = { position: [0, 0, 10], target: [0, 0, 0] };
  const to: View = { position: [8, 0, 10], target: [8, 0, 0] };
  expect(viewBetween(from, to, 0)).toEqual(from);
  expect(viewBetween(from, to, 0.5)).toEqual({ position: [4, 0, 10], target: [4, 0, 0] });
  expect(viewBetween(from, to, 1)).toEqual(to);
  expect(viewBetween(from, to, 7)).toEqual(to);
});
