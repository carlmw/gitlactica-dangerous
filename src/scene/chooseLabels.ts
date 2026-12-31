import type { Vector } from "../galaxy/layout";
import { settings } from "../settings";

/** Something that could have a label. Sizes and places are in pixels. */
export type Candidate = {
  id: string;
  kind: "planet" | "ship";
  /** The middle of the label's top edge. */
  x: number;
  y: number;
  width: number;
  /** How far it is from the camera. */
  distance: number;
  /** Whether it is the focused planet or followed ship. */
  isPicked: boolean;
};

/**
 * Chooses which things have labels: the picked ones, then the closest, leaving out
 * any label that would overlap one already chosen. `shown` has the ids of those
 * with labels now, which are favoured so that labels don't flicker.
 */
export function chooseLabels(
  candidates: Candidate[],
  shown: ReadonlySet<string>,
  screen: { width: number; height: number },
): Set<string> {
  const { mostPlanets, mostShips, shipDistance, keep, height, gap, top, bottom } = settings.labels;
  const nearness = ({ id, distance }: Candidate) => distance * (shown.has(id) ? 1 - keep : 1);
  const possible = candidates
    .filter(
      (label) =>
        label.x + label.width / 2 > 0 &&
        label.x - label.width / 2 < screen.width &&
        label.y >= top &&
        label.y + height <= screen.height - bottom &&
        (label.isPicked || label.kind === "planet" || nearness(label) <= shipDistance),
    )
    .sort(
      (a, b) =>
        Number(b.isPicked) - Number(a.isPicked) ||
        nearness(a) - nearness(b) ||
        (a.id < b.id ? -1 : 1),
    );

  const left = { planet: mostPlanets, ship: mostShips };
  const chosen: Candidate[] = [];
  for (const label of possible) {
    if (left[label.kind] === 0) continue;
    const overlaps = chosen.some(
      ({ x, y, width }) =>
        Math.abs(x - label.x) < (width + label.width) / 2 + gap && Math.abs(y - label.y) < height + gap,
    );
    if (overlaps) continue;
    chosen.push(label);
    left[label.kind]--;
  }
  return new Set(chosen.map(({ id }) => id));
}

/** Whether a planet hides this point from the camera. */
export function isBehindPlanet(
  point: Vector,
  camera: Vector,
  planets: { position: Vector; radius: number }[],
) {
  const [dx, dy, dz] = [point[0] - camera[0], point[1] - camera[1], point[2] - camera[2]];
  const length = Math.hypot(dx, dy, dz);
  return planets.some(({ position, radius }) => {
    const [x, y, z] = [position[0] - camera[0], position[1] - camera[1], position[2] - camera[2]];
    // How far along the line of sight it passes closest to the planet's centre.
    const along = (x * dx + y * dy + z * dz) / length;
    if (along <= 0 || along >= length - radius / 2) return false;
    return x * x + y * y + z * z - along * along < radius * radius;
  });
}
