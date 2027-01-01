import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Person } from "../history/types";

/**
 * A ship's shape. It is 1 long, with its nose towards +z, its top towards +y and
 * its middle at 0. To use a different model, such as one made elsewhere, make one
 * of these from it. Nothing about how ships move depends on it.
 */
export type ShipDesign = {
  /** Needs an attribute called `finish`, with a number from `finishes` for each corner. */
  hull: BufferGeometry;
  engines: Engine[];
};

/** The middle of an engine's open end, where its glow comes out. */
export type Engine = { at: Point; radius: number };

/** What each part of a hull is made of. */
export const finishes = { plain: 0, painted: 1, lit: 2, dark: 3 } as const;
type Finish = keyof typeof finishes;

type Point = [x: number, y: number, z: number];

/** Our own designs, made from simple solids. None of it comes from an existing ship. */
export function createShipDesigns(): Record<Person["kind"], ShipDesign> {
  return { human: createSeed(), bot: createDrum() };
}

/** A flat hull like a seed, with wings that reach forwards like arms and an engine under each. */
function createSeed(): ShipDesign {
  const engines: Engine[] = [-1, 1].map((side) => ({ at: [side * 0.14, -0.045, -0.47], radius: 0.05 }));
  const hull = [
    solid("plain", [
      oval(0.5, 0.03, 0.016, -0.014), oval(0.38, 0.085, 0.044, -0.008), oval(0.1, 0.135, 0.07),
      oval(-0.2, 0.13, 0.074), oval(-0.42, 0.075, 0.045, 0.01),
    ]),
    solid("dark", [
      oval(0.36, 0.03, 0.01, 0.026), oval(0.27, 0.062, 0.022, 0.038), oval(0.16, 0.06, 0.026, 0.048),
      oval(0.08, 0.03, 0.014, 0.06),
    ]),
    // A spine from the canopy to the tail.
    solid("painted", [oval(0.07, 0.016, 0.014, 0.062), oval(-0.25, 0.022, 0.03, 0.07), oval(-0.43, 0.012, 0.018, 0.05)]),
    ...[-1, 1].flatMap((side) => {
      const wing = (out: number, drop: number, back: number, front: number, thickness: number) =>
        slice(side * out, drop, back, front, thickness);
      return [
        solid("plain", [wing(0.09, -0.01, -0.38, -0.08, 0.04), wing(0.28, -0.04, -0.12, 0.12, 0.024)]),
        solid("painted", [wing(0.28, -0.04, -0.12, 0.12, 0.026), wing(0.36, -0.055, 0.08, 0.33, 0.012)]),
        solid("lit", [wing(0.358, -0.055, 0.12, 0.26, 0.018), wing(0.37, -0.057, 0.13, 0.25, 0.012)]),
        // A short, wide fin that lies almost flat.
        solid("painted", [
          [[side * 0.06, 0.05, -0.22], [side * 0.06, 0.03, -0.22], [side * 0.06, 0.03, -0.42], [side * 0.06, 0.05, -0.42]],
          [[side * 0.23, 0.115, -0.4], [side * 0.23, 0.107, -0.4], [side * 0.23, 0.107, -0.49], [side * 0.23, 0.115, -0.49]],
        ]),
      ];
    }),
    ...engines.flatMap(({ at: [x, y, z], radius }) => [
      solid("plain", [
        oval(-0.14, radius * 0.5, radius * 0.5, y, x), oval(-0.22, radius * 1.1, radius * 1.1, y, x),
        oval(-0.4, radius * 1.15, radius * 1.15, y, x),
      ]),
      solid("dark", [oval(-0.4, radius * 1.05, radius * 1.05, y, x), oval(z + 0.004, radius * 1.1, radius * 1.1, y, x)]),
      solid("lit", [oval(z + 0.004, radius * 0.8, radius * 0.8, y, x), oval(z, radius * 0.7, radius * 0.7, y, x)]),
    ]),
  ];
  return { hull: join(hull), engines };
}

/** A blunt drum with four tanks, one large engine and a mast. There is nobody inside, so it has no canopy. */
function createDrum(): ShipDesign {
  const engines: Engine[] = [{ at: [0, 0, -0.5], radius: 0.11 }];
  const hull = [
    solid("plain", [round(0.24, 0.13), round(0.18, 0.17), round(-0.24, 0.17), round(-0.3, 0.12)]),
    solid("painted", [round(0.1, 0.185), round(0, 0.185)]),
    solid("lit", [round(0.255, 0.085), round(0.235, 0.095)]),
    solid("dark", [round(0.275, 0.05), round(0.25, 0.055)]),
    solid("dark", [round(-0.28, 0.08), round(-0.496, 0.13)]),
    solid("lit", [round(-0.496, 0.1), round(-0.5, 0.09)]),
    solid("dark", [oval(0.5, 0.005, 0.005, 0.1), oval(0.2, 0.009, 0.009, 0.1)]),
    ...[0, 1, 2, 3].flatMap((quarter) => {
      const angle = Math.PI / 4 + (quarter * Math.PI) / 2;
      const [x, y] = [Math.cos(angle) * 0.225, Math.sin(angle) * 0.225];
      return [
        solid("plain", [
          oval(0.06, 0.035, 0.035, y, x), oval(0.02, 0.062, 0.062, y, x), oval(-0.2, 0.062, 0.062, y, x),
          oval(-0.24, 0.035, 0.035, y, x),
        ]),
        solid("painted", [oval(-0.07, 0.068, 0.068, y, x), oval(-0.11, 0.068, 0.068, y, x)]),
      ];
    }),
  ];
  return { hull: join(hull), engines };
}

/** An eight-sided outline across the ship. */
function oval(z: number, width: number, height: number, y = 0, x = 0): Point[] {
  return Array.from({ length: 8 }, (_, i) => {
    const angle = ((i + 0.5) / 8) * 2 * Math.PI;
    return [x + Math.cos(angle) * width, y + Math.sin(angle) * height, z];
  });
}

function round(z: number, radius: number) {
  return oval(z, radius, radius);
}

/** A thin outline along the ship, for one end of a wing. */
function slice(x: number, y: number, back: number, front: number, thickness: number): Point[] {
  const middle = back + (front - back) * 0.4;
  return [[x, y, back], [x, y + thickness / 2, middle], [x, y, front], [x, y - thickness / 2, middle]];
}

/** Joins outlines that have the same number of corners, and closes both ends. It must not curve inwards much. */
function solid(finish: Finish, outlines: Point[][]) {
  const middle = new Vector3();
  const corners = outlines.flat();
  for (const corner of corners) middle.add(new Vector3(...corner));
  middle.divideScalar(corners.length);

  const places: number[] = [];
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  const [facing, outwards] = [new Vector3(), new Vector3()];
  const triangle = (...points: [Point, Point, Point]) => {
    [a, b, c].forEach((corner, i) => corner.set(...(points[i] as Point)));
    facing.subVectors(b, a).cross(outwards.subVectors(c, a));
    outwards.copy(a).add(b).add(c).divideScalar(3).sub(middle);
    // Only the side that a triangle faces is drawn.
    const [first, second, third] = points;
    places.push(...(facing.dot(outwards) < 0 ? [first, third, second] : [first, second, third]).flat());
  };
  const close = (outline: Point[]) => {
    for (let i = 2; i < outline.length; i++) triangle(outline[0] as Point, outline[i - 1] as Point, outline[i] as Point);
  };
  outlines.slice(1).forEach((outline, i) => {
    const previous = outlines[i] as Point[];
    outline.forEach((corner, j) => {
      const next = (j + 1) % outline.length;
      triangle(previous[j] as Point, corner, previous[next] as Point);
      triangle(previous[next] as Point, corner, outline[next] as Point);
    });
  });
  close(outlines[0] as Point[]);
  close(outlines.at(-1) as Point[]);

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(places), 3));
  geometry.setAttribute("finish", new BufferAttribute(new Float32Array(places.length / 3).fill(finishes[finish]), 1));
  // Corners aren't shared, so each face is flat.
  geometry.computeVertexNormals();
  return geometry;
}

function join(parts: BufferGeometry[]) {
  const joined = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return joined;
}
