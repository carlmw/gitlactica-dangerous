import { ease } from "../ease";
import { settings } from "../settings";

/**
 * How far clouds have drifted. It follows screen time and not a clock, so a
 * moment always looks the same. A new schedule reaches the same date at another
 * screen time, so clouds ease to their new place. See `createPlanetRadii`.
 */
export function createCloudDrift() {
  let schedule: object | null = null;
  let shown = 0;
  let from: number | null = null;
  let seconds = 0;

  return (screenTime: number, current: object, frameSeconds: number) => {
    if (current === schedule) {
      seconds += frameSeconds;
    } else {
      from = schedule && shown;
      seconds = 0;
      schedule = current;
    }
    const target = screenTime * settings.planet.cloudSpeed;
    const share = ease(Math.min(seconds / settings.ships.blendSeconds, 1));
    shown = from === null || share >= 1 ? target : from + (target - from) * share;
    return shown;
  };
}
