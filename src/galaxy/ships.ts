import type { Person } from "../history/types";
import { settings } from "../settings";
import { flashesToSkip, jumpBetween } from "./flashes";
import type { Vector } from "./layout";
import { createTripPlan, entering, inOrbit, jumping, leaving, type Pose, type Stay, type Trip } from "./paths";
import { countWhere } from "./search";
import { add, scale } from "./vectors";
import { type ShipPlan, tripSeconds, type Visit } from "./visits";

const { leaveSeconds, jumpSeconds, enterSeconds } = settings.ships;

/**
 * Leaving and entering are the slow parts of a trip, close to a planet. Leaving
 * climbs to a higher orbit and turns to face the way ahead. The jump is the fast
 * part between them, and ends lined up with the next orbit. The ship is visible
 * throughout, stretched into a streak while it jumps, so the jump keeps clear of
 * planets too.
 */
export type Phase = "orbit" | "leave" | "jump" | "enter";

export type Ship = {
  person: Person;
  position: Vector;
  /** Where the ship is heading and which way up it is. Both have length 1. */
  direction: Vector;
  up: Vector;
  phase: Phase;
  /** How far through that part of the trip it is, from 0 to 1. 0 in orbit. */
  progress: number;
  /** The planet it is orbiting, leaving or entering orbit at, if any. */
  repoId: string | null;
  /** The planet that a trip ends at, if any. Null in orbit. */
  headingFor: string | null;
  /** Whether its jump, burst or bomb may flash now. Too many nearby would be unsafe. */
  mayFlash: boolean;
  /** Where its jump starts and ends, during a jump. */
  jump: { start: Vector; end: Vector } | null;
  /** The visit whose burst or bombs are going off now, if any. */
  visit: Visit | null;
};

/** A ship's plan, with where it is between its trips. */
export type ShipSchedule = ShipPlan & {
  /** In order. A trip takes the ship from each one to the next. */
  stays: Stay[];
  /** The trip to a stay, by its place in `stays`. The first has none. Until this is called, the stay may have no orbit. */
  tripTo: (stay: number) => Trip;
  /** See `flashesToSkip`. */
  skippedFlashes: Set<number>;
  /** Everything that jumps have to miss. */
  planets: Vector[];
};

export function addStays(plans: ShipPlan[], positions: Map<string, Vector>): ShipSchedule[] {
  const ships = plans.map((plan) => ({ ...plan, stays: staysOf(plan) }));
  const tripTo = createTripPlan(ships, positions);
  const skipped = flashesToSkip(ships);
  const planets = [...positions.values()];
  return ships.map((ship, index) => ({
    ...ship, tripTo: (stay) => tripTo(index, stay), skippedFlashes: skipped[index] ?? new Set(), planets,
  }));
}

function staysOf({ visits, leavesAt }: ShipPlan) {
  const stays: Stay[] = [];
  for (const { repoId, departs, leftAt } of visits) {
    if (departs === null) continue;
    const current = stays.at(-1);
    if (current) current.to = leftAt ?? departs;
    if (!current || leftAt !== null) {
      const from = leftAt === null ? departs : leftAt + tripSeconds;
      stays.push({ repoId: null, from, to: departs, orbit: null });
    }
    stays.push({ repoId, from: departs + tripSeconds, to: Infinity, orbit: null });
  }
  const last = stays.at(-1);
  if (last && leavesAt !== null) {
    last.to = leavesAt;
    stays.push({ repoId: null, from: leavesAt + tripSeconds, to: Infinity, orbit: null });
  }
  return stays;
}

/**
 * Where a ship is at a screen time, or null when it is outside the galaxy. This
 * is worked out from the schedule alone, never from an earlier moment.
 */
export function shipAt({ person, visits, stays, tripTo, skippedFlashes, planets }: ShipSchedule, time: number): Ship | null {
  // The last stay whose trip has started.
  const index = countWhere(stays, ({ from }, i) => (stays[i - 1]?.to ?? from) <= time) - 1;
  const stay = stays[index];
  if (!stay) return null;
  // This also settles the stay's orbit.
  const trip = index > 0 ? tripTo(index) : null;

  if (time >= stay.from || !trip) {
    // A ship out of sight is there from the moment that it sets off.
    if (!stay.orbit) return null;
    const started = visits[visitsStartedBy(visits, time) - 1];
    const visit = started && time < started.to ? started : null;
    const effect = visit && (visit.bombs.findLast(({ from }) => from <= time) ?? visit.burst);
    return {
      person, ...poseOf(inOrbit(stay.orbit, time)), phase: "orbit", progress: 0, repoId: stay.repoId,
      headingFor: null, jump: null, mayFlash: effect !== null && !skippedFlashes.has(effect.from), visit,
    };
  }

  const previous = stays[index - 1] as Stay;
  const { jumpsAt, entersAt } = jumpBetween(previous, stay);
  const nearestEnd = time < (jumpsAt + entersAt) / 2 ? jumpsAt : entersAt;
  const common = { person, visit: null, jump: null, headingFor: stay.repoId, mayFlash: !skippedFlashes.has(nearestEnd) };
  if (time < jumpsAt) {
    const progress = (time - previous.to) / leaveSeconds;
    return { ...common, ...poseOf(leaving(previous, trip, progress)), phase: "leave", progress, repoId: previous.repoId };
  }
  if (time < entersAt) {
    const progress = (time - jumpsAt) / jumpSeconds;
    // Not the whole trip, which changes as more of it is worked out.
    const jump = { start: trip.start, end: trip.end };
    return { ...common, ...poseOf(jumping(previous, stay, trip, progress, planets)), phase: "jump", progress, repoId: null, jump };
  }
  const progress = (time - entersAt) / enterSeconds;
  return { ...common, ...poseOf(entering(stay, trip, progress)), phase: "enter", progress, repoId: stay.repoId };
}

export function visitsStartedBy(visits: Visit[], time: number) {
  return countWhere(visits, ({ burst }) => burst.from <= time);
}

/** Ships keep level with the galaxy as far as their direction allows. */
function poseOf({ position, direction }: Pose) {
  const up = add([0, 1, 0], direction, -direction[1]);
  const length = Math.hypot(...up);
  // Straight up or down, any way round will do.
  return { position, direction, up: length > 1e-6 ? scale(up, 1 / length) : ([1, 0, 0] as Vector) };
}
