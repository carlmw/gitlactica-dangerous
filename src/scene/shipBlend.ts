import { Vector3 } from "three";
import { systemRadius } from "../galaxy/layout";
import { settings } from "../settings";

/** Ships keep this far from a planet's centre, whatever size it is drawn. */
const CLEARANCE = settings.planet.maxRadius + settings.ships.blendClearance;
/** Makes `squeeze` leave no join where a planet's space ends. */
const POWER = systemRadius / (systemRadius - CLEARANCE);
const { blendBends, blendMiss } = settings.ships;
const SIDES = 8;

/**
 * Where to draw a ship on its way from where it was to a place that is itself
 * moving. `share` goes from 0 to 1.
 */
export type Blend = (target: Vector3, share: number) => Vector3;

/**
 * A nearly straight way to a ship's new place that goes round planets.
 *
 * It is worked out in a space where each planet, with the room it needs, is
 * squeezed to a point. A line there turns into a path that is always clear of
 * planets. The only trouble is a line that goes right through one of the points,
 * because the ship would whip round the planet. So it bends to miss them, by an
 * amount chosen once, at the start, so that the path can't change its mind.
 *
 * `later` is anywhere else that the new place may move to on the way.
 */
export function createBlend(from: Vector3, to: Vector3, planets: Vector3[], later: Vector3[] = []): Blend {
  const start = squeeze(from, planets);
  const bend = chooseBend(start, squeeze(to, planets), planets, later.map((place) => squeeze(place, planets)));
  return (target, share) => {
    const place = squeeze(target, planets).lerp(start, 1 - share);
    return unsqueeze(place.addScaledVector(bend, bendAt(share)), planets);
  };
}

function bendAt(share: number) {
  return 4 * share * (1 - share);
}

/** Planets' spaces don't overlap, so a point is in one at most. */
function squeeze(point: Vector3, planets: Vector3[]) {
  return rescale(point, planets, (share) =>
    (Math.max(share * systemRadius - CLEARANCE, 0) / (systemRadius - CLEARANCE)) ** (1 / POWER));
}

function unsqueeze(point: Vector3, planets: Vector3[]) {
  return rescale(point, planets, (share) =>
    (CLEARANCE + (systemRadius - CLEARANCE) * share ** POWER) / systemRadius);
}

/** Changes how far a point is from the planet whose space it is in, as a share of that space. */
function rescale(point: Vector3, planets: Vector3[], change: (share: number) => number) {
  const planet = planets.find((planet) => planet.distanceToSquared(point) < systemRadius ** 2);
  if (!planet) return point.clone();
  const outwards = point.clone().sub(planet);
  const distance = outwards.length();
  if (distance === 0) outwards.set(0, 1, 0);
  return outwards.setLength(change(distance / systemRadius) * systemRadius).add(planet);
}

/** The smallest bend that misses every planet well, or failing that, the one that misses by most. */
function chooseBend(from: Vector3, to: Vector3, planets: Vector3[], later: Vector3[]) {
  const line = to.clone().sub(from);
  const across = new Vector3(0, 1, 0).cross(line);
  if (across.lengthSq() < 1e-6) across.set(1, 0, 0);
  across.normalize();
  const over = line.clone().cross(across).normalize();
  if (over.lengthSq() === 0) over.set(0, 1, 0);

  const widest = Math.max(...blendBends);
  // The new place may be anywhere between these by the time the ship gets there.
  const lines = [to, ...later.flatMap((end) => [0.25, 0.5, 0.75, 1].map((share) => to.clone().lerp(end, share)))]
    .map((end) => end.clone().sub(from));
  const nearby = planets.filter((planet) => lines.some((line) => missOf(planet, from, line) < widest + blendMiss));
  let best = new Vector3();
  let furthest = missedBy(best);
  for (const size of blendBends) {
    for (let side = 0; side < SIDES && furthest < blendMiss; side++) {
      const angle = (side / SIDES) * 2 * Math.PI;
      const bend = across.clone().multiplyScalar(size * Math.cos(angle)).addScaledVector(over, size * Math.sin(angle));
      const miss = missedBy(bend);
      if (miss > furthest) [best, furthest] = [bend, miss];
    }
  }
  return best;

  function missedBy(bend: Vector3) {
    return Math.min(...lines.map((line) => missedOn(line, bend)));
  }

  function missedOn(line: Vector3, bend: Vector3) {
    let least = Infinity;
    const steps = Math.ceil(line.length() + 2 * bend.length()) + 4;
    const place = new Vector3();
    for (let i = 0; i <= steps; i++) {
      const share = i / steps;
      place.copy(from).addScaledVector(line, share).addScaledVector(bend, bendAt(share));
      for (const planet of nearby) least = Math.min(least, planet.distanceToSquared(place));
    }
    return Math.sqrt(least);
  }
}

/** How close a line comes to a point. */
function missOf(point: Vector3, from: Vector3, line: Vector3) {
  const offset = point.clone().sub(from);
  const along = Math.min(Math.max(offset.dot(line) / (line.lengthSq() || 1), 0), 1);
  return offset.addScaledVector(line, -along).length();
}
