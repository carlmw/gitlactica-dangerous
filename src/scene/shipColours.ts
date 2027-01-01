import { Color } from "three";
import type { Person } from "../history/types";
import { seededRandom } from "../random";

/** What makes one ship different from another of the same design. */
export type ShipColours = {
  /** Most of the ship. */
  hull: Color;
  /** Its painted parts. */
  trim: Color;
  /** Its engines and lights, and the streak it leaves when it jumps. */
  engine: Color;
};

/** Depends only on who it belongs to, so a ship never changes colour. Bots are all in shades of orange. */
export function shipColours({ id, kind }: Pick<Person, "id" | "kind">): ShipColours {
  const random = seededRandom(`${id} ship`);
  const between = (least: number, most: number) => least + random.next() * (most - least);
  const colour = (hue: number, saturation: number, lightness: number) =>
    new Color().setHSL(hue, saturation, lightness);

  if (kind === "bot") {
    return {
      hull: colour(0.09, 0.12, between(0.3, 0.45)),
      trim: colour(between(0.06, 0.1), 0.95, between(0.46, 0.56)),
      engine: colour(between(0.06, 0.09), 1, 0.55),
    };
  }
  return {
    hull: colour(0.6, between(0.05, 0.25), between(0.68, 0.84)),
    // All the way round from yellow to red, leaving out the bots' orange.
    trim: colour(between(0.15, 1), between(0.65, 0.9), between(0.42, 0.56)),
    engine: colour(between(0.5, 0.68), 1, 0.62),
  };
}
