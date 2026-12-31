import { ease } from "../ease";
import type { Planet } from "../galaxy/schedule";
import { settings } from "../settings";

export type PlanetRadii = ReturnType<typeof createPlanetRadii>;

/**
 * How large to draw each planet, by repo id. Just after the schedule is replaced,
 * other commits may be waiting, so planets ease to their new size while ships
 * move to their new places. See `createShipPoses`, which works the same way.
 */
export function createPlanetRadii() {
  let schedule: object | null = null;
  let seconds = 0;
  const shown = new Map<string, number>();
  const from = new Map<string, number>();

  return {
    get: (repoId: string) => shown.get(repoId),
    /** The same planets, with the radius that each is drawn at. */
    drawn: (planets: Planet[]): Planet[] =>
      planets.map((planet) => ({ ...planet, radius: shown.get(planet.repo.id) ?? planet.radius })),
    /** Call once a frame with the time since the last one, even while paused. */
    update(planets: Planet[], current: object, frameSeconds: number) {
      if (current === schedule) {
        seconds += frameSeconds;
      } else {
        from.clear();
        for (const [id, radius] of shown) from.set(id, radius);
        seconds = 0;
        schedule = current;
      }
      const share = ease(Math.min(seconds / settings.ships.blendSeconds, 1));
      shown.clear();
      for (const { repo, radius } of planets) {
        const start = from.get(repo.id);
        const isBlending = start !== undefined && share < 1;
        shown.set(repo.id, isBlending ? start + (radius - start) * share : radius);
      }
    },
  };
}
