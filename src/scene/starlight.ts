import type { Vector } from "../galaxy/layout";
import { settings } from "../settings";

/** A planet, as far as light is concerned. */
export type Ball = { position: Vector; radius: number };

/** The middle of the spiral, which `layoutPlanets` leaves empty. */
export const STAR: Vector = [0, 0, 0];

/**
 * The share of the star that can be seen from a point, from 0 to 1, with planets
 * in the way. It changes smoothly, because the star has a size.
 *
 * This is for ships and the lens flare. Planets don't darken each other, because
 * they never move, so one in shadow would stay dark for good.
 */
export function starlightAt(point: Vector, planets: Ball[]) {
  const star = towards(point, STAR);
  if (star.distance <= settings.star.radius) return 1;
  const starSize = Math.asin(settings.star.radius / star.distance);
  let light = 1;
  for (const { position, radius } of planets) {
    const planet = towards(point, position);
    if (planet.distance >= star.distance) continue;
    const size = Math.asin(Math.min(radius / planet.distance, 1));
    const cosine = dot(star.offset, planet.offset) / (star.distance * planet.distance);
    const apart = Math.acos(Math.min(Math.max(cosine, -1), 1));
    // 0 when the planet's edge first touches the star's, and 1 when it is all across.
    const covered = Math.min(Math.max((starSize + size - apart) / (2 * Math.min(starSize, size)), 0), 1);
    light *= 1 - covered * Math.min(size / starSize, 1) ** 2;
  }
  return light;
}

function towards(from: Vector, to: Vector) {
  const offset: Vector = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  return { offset, distance: Math.hypot(...offset) || Number.EPSILON };
}

function dot(a: Vector, b: Vector) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
