import type { Node } from "three/webgpu";
import { dot, float, floor, Fn, fract, ivec3, mix, uint, uvec3, vec3 } from "three/tsl";

type Vec3 = Node<"vec3">;

// Giving Fn a layout makes a real shader function, called rather than inlined.

/**
 * Three random numbers from 0 to 1 for a point with whole numbers for x, y and z.
 * It multiplies by large odd numbers and folds the high bits back into the low
 * ones, so that points next to each other have nothing in common.
 */
export const hash33 = Fn(
  ([p]: [Vec3]) => {
    const q = uvec3(ivec3(p)).toVar();
    const n = q.x.mul(uint(0x9e3779b1)).toVar();
    const fold = (by: number) => n.assign(n.bitXor(n.shiftRight(uint(by))));
    fold(15);
    n.assign(n.add(q.y).mul(uint(0x85ebca77)));
    fold(13);
    n.assign(n.add(q.z).mul(uint(0xc2b2ae3d)));
    fold(16);
    n.assign(n.mul(uint(0x2c1b3c6d)));
    fold(15);
    const share = (by: number) => float(n.mul(uint(by)).shiftRight(uint(8))).div(2 ** 24);
    return vec3(share(1), share(0x6c8e9cf5), share(0x3a8f05c5));
  },
  { p: "vec3", return: "vec3" },
);

const corner = Fn(
  ([cell, local, c]: [Vec3, Vec3, Vec3]) => dot(hash33(cell.add(c)).mul(2).sub(1), local.sub(c)),
  { cell: "vec3", local: "vec3", c: "vec3", return: "float" },
);

/** Smooth noise around 0. */
export const noise3 = Fn(
  ([p]: [Vec3]) => {
    const cell = floor(p).toVar();
    const f = fract(p).toVar();
    const u = f.mul(f).mul(f).mul(f.mul(f.mul(6).sub(15)).add(10)).toVar();
    const at = (x: number, y: number, z: number) => corner(cell, f, vec3(x, y, z));
    const x00 = mix(at(0, 0, 0), at(1, 0, 0), u.x);
    const x10 = mix(at(0, 1, 0), at(1, 1, 0), u.x);
    const x01 = mix(at(0, 0, 1), at(1, 0, 1), u.x);
    const x11 = mix(at(0, 1, 1), at(1, 1, 1), u.x);
    return mix(mix(x00, x10, u.y), mix(x01, x11, u.y), u.z);
  },
  { p: "vec3", return: "float" },
);

// Layers of ever finer noise. More layers show the same shapes in more detail.

export const fbm2 = Fn(
  ([p]: [Vec3]) => noise3(p).mul(0.5).add(noise3(p.mul(2.03).add(17.1)).mul(0.25)),
  { p: "vec3", return: "float" },
);

export const fbm3 = Fn(
  ([p]: [Vec3]) => fbm2(p).add(noise3(p.mul(4.12).add(31.7)).mul(0.125)),
  { p: "vec3", return: "float" },
);

export const fbm5 = Fn(
  ([p]: [Vec3]) =>
    fbm3(p)
      .add(noise3(p.mul(8.36).add(5.3)).mul(0.0625))
      .add(noise3(p.mul(16.9).add(11.9)).mul(0.03125)),
  { p: "vec3", return: "float" },
);
