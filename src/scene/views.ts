import { ease } from "../ease";
import { systemRadius, type Vector } from "../galaxy/layout";
import { settings } from "../settings";

/** Where the camera is, and the point it looks at and orbits. */
export type View = { position: Vector; target: Vector };

/** `aspect` is the width of the canvas divided by its height. */
export function overviewOf(positions: Vector[], aspect: number): View {
  const target: Vector = [middle(positions, 0), middle(positions, 1), middle(positions, 2)];
  const reach = Math.max(0, ...positions.map((position) => distanceBetween(position, target)));
  const distance = distanceToFit(reach + settings.planet.maxRadius, aspect);
  const angle = (settings.camera.overviewAngle * Math.PI) / 180;
  return {
    position: [
      target[0],
      target[1] + distance * Math.sin(angle),
      target[2] + distance * Math.cos(angle),
    ],
    target,
  };
}

/** Moves in on a planet without turning the camera. */
export function focusOn(planet: Vector, from: View, aspect: number): View {
  const scale = distanceToFit(systemRadius, aspect) / distanceBetween(from.position, from.target);
  return {
    position: [
      planet[0] + (from.position[0] - from.target[0]) * scale,
      planet[1] + (from.position[1] - from.target[1]) * scale,
      planet[2] + (from.position[2] - from.target[2]) * scale,
    ],
    target: planet,
  };
}

/** A view on the way from one to another. `progress` goes from 0 to 1. */
export function viewBetween(from: View, to: View, progress: number): View {
  if (progress >= 1) return to;
  const eased = ease(progress);
  return {
    position: vectorBetween(from.position, to.position, eased),
    target: vectorBetween(from.target, to.target, eased),
  };
}

function vectorBetween(from: Vector, to: Vector, share: number): Vector {
  return [
    from[0] + (to[0] - from[0]) * share,
    from[1] + (to[1] - from[1]) * share,
    from[2] + (to[2] - from[2]) * share,
  ];
}

/** How far back the camera has to be for a sphere to fit in the narrower direction. */
export function distanceToFit(radius: number, aspect: number) {
  const { fieldOfView, margin } = settings.camera;
  const halfHeight = Math.tan((fieldOfView * Math.PI) / 360);
  return (radius * margin) / Math.sin(Math.atan(halfHeight * Math.min(aspect, 1)));
}

function middle(positions: Vector[], axis: 0 | 1 | 2) {
  if (positions.length === 0) return 0;
  const values = positions.map((position) => position[axis]);
  return (Math.min(...values) + Math.max(...values)) / 2;
}

function distanceBetween(a: Vector, b: Vector) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}
