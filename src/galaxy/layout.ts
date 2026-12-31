import type { Repo } from "../history/types";
import { seededRandom } from "../random";
import { settings } from "../settings";

export type Vector = [x: number, y: number, z: number];

/** No other planet's space comes within this distance of a planet's centre. */
export const systemRadius = settings.planet.maxRadius + settings.layout.orbitRoom;

/** Turning by this each time spreads things out evenly, however many there are. */
export const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/** Places left empty in the middle of the spiral, for the star. */
const EMPTY_PLACES = 3;

/** With that gap, points on a spiral of scale 1 are never closer than this. */
const CLOSEST_POINTS = 1.65;

/**
 * Places planets along a flat spiral, oldest in the middle, by repo id. Repos
 * created at the same moment are placed in id order.
 *
 * Each place depends only on the repo's own rank and id, so a newer repo can't
 * move the others. The id shifts the planet a little from its place, and the
 * spiral is wide enough that two shifted neighbours still can't overlap.
 */
export function layoutPlanets(repos: readonly Repo[]): Map<string, Vector> {
  const { sidewaysDrift, verticalDrift } = settings.layout;
  const scale = (2 * systemRadius + 2 * sidewaysDrift) / CLOSEST_POINTS;

  return new Map(
    repos.toSorted(byCreation).map(({ id }, rank) => {
      const angle = rank * GOLDEN_ANGLE;
      const distance = scale * Math.sqrt(rank + EMPTY_PLACES);
      const random = seededRandom(id);
      const driftAngle = random.next() * 2 * Math.PI;
      const drift = random.next() * sidewaysDrift;
      return [
        id,
        [
          distance * Math.cos(angle) + drift * Math.cos(driftAngle),
          (random.next() * 2 - 1) * verticalDrift,
          distance * Math.sin(angle) + drift * Math.sin(driftAngle),
        ],
      ];
    }),
  );
}

function byCreation(a: Repo, b: Repo) {
  return a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1);
}
