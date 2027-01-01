import { Color, Vector3 } from "three";
import type { Repo } from "../history/types";
import { languageColour } from "../languages";
import { seededRandom } from "../random";

/** What makes one planet different from another. The shaders in `planetMaterials` draw it. */
export type PlanetLook = {
  /** Which part of the endless noise its land comes from. */
  offset: Vector3;
  /** Higher means more sea. The noise is mostly from -0.3 to 0.3. */
  seaLevel: number;
  /** From 0 to 1: how far its features are drawn out into bands round it. */
  banding: number;
  /** How much of it clouds cover. 0 is average. */
  cloudiness: number;
  /** How far its ice reaches from the poles. 0 is average. */
  ice: number;
  /** How far its poles lean, in radians, and which way. */
  lean: number;
  leanTowards: number;
  sea: Color;
  land: Color;
  peak: Color;
  air: Color;
};

/** Depends only on the repo's id and main language, so it never changes with time. */
export function planetLook({ id, language }: Pick<Repo, "id" | "language">): PlanetLook {
  // Not just the id, which `layoutPlanets` uses, so that looks don't follow places.
  const random = seededRandom(`${id} look`);
  const between = (least: number, most: number) => least + random.next() * (most - least);
  const { h: hue, s: colourfulness } = new Color(languageColour(language)).getHSL({ h: 0, s: 0, l: 0 });
  const tint = (shift: number, saturation: number, lightness: number) =>
    new Color().setHSL(hue + shift, saturation * colourfulness, lightness);

  return {
    offset: new Vector3(random.next(), random.next(), random.next()).multiplyScalar(40),
    seaLevel: between(-0.14, 0.1),
    // Most planets have continents, and about one in four has bands.
    banding: random.chance(0.25) ? between(0.6, 1) : between(0, 0.15),
    cloudiness: between(-0.08, 0.08),
    ice: between(-0.1, 0.12),
    lean: between(0, 0.5),
    leanTowards: between(0, 2 * Math.PI),
    sea: tint(between(-0.12, 0.12), 0.9, between(0.09, 0.17)),
    land: tint(between(-0.05, 0.05), between(0.6, 0.85), between(0.26, 0.4)),
    peak: tint(0, 0.2, between(0.65, 0.8)),
    air: tint(0, 1, 0.6),
  };
}
