import type { Vector } from "./layout";

export function add(a: Vector, b: Vector, amount = 1): Vector {
  return [a[0] + b[0] * amount, a[1] + b[1] * amount, a[2] + b[2] * amount];
}

export function scale(a: Vector, amount: number): Vector {
  return [a[0] * amount, a[1] * amount, a[2] * amount];
}

export function dot(a: Vector, b: Vector) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function cross(a: Vector, b: Vector): Vector {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

export function lengthOf(a: Vector) {
  return Math.sqrt(dot(a, a));
}

export function unit(a: Vector): Vector {
  return scale(a, 1 / lengthOf(a));
}
