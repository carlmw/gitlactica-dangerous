import { type Camera, Vector3 } from "three";
import { settings } from "../settings";
import { type Ball, STAR, starlightAt } from "./starlight";

const place = new Vector3();

/**
 * Where the star is, from 0 to 1 across and down the screen, and how bright a
 * flare it makes, from 0 to 1. The camera's matrices have to be up to date.
 */
export function starOnScreen(camera: Camera, planets: Ball[]) {
  place.set(...STAR).applyMatrix4(camera.matrixWorldInverse);
  const isAhead = place.z < 0;
  place.applyMatrix4(camera.projectionMatrix);
  const past = Math.max(Math.abs(place.x), Math.abs(place.y)) - 1;
  const inView = isAhead ? Math.min(Math.max(1 - past / settings.star.flareFade, 0), 1) : 0;
  return {
    x: (place.x + 1) / 2,
    y: (1 - place.y) / 2,
    brightness: inView && inView * starlightAt(camera.position.toArray(), planets),
  };
}
