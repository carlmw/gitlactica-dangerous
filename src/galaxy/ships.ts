import type { Person } from "../history/types";
import { settings } from "../settings";
import { flashesToSkip, jumpBetween } from "./flashes";
import { GOLDEN_ANGLE, systemRadius, type Vector } from "./layout";
import { countWhere } from "./search";
import { type ShipPlan, tripSeconds, type Visit } from "./visits";

const { orbits: orbitSettings } = settings;
const { leaveSeconds, jumpSeconds, enterSeconds } = settings.ships;

const TURN_RATE = (2 * Math.PI) / orbitSettings.period;

/**
 * Leaving and entering are the slow parts of a trip, close to a planet. The jump
 * is the fast part between them. The ship is visible throughout, stretched into a
 * streak while it jumps, so the jump keeps clear of planets too.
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
  /** The visit whose burst or bombs are going off now, if any. */
  visit: Visit | null;
};

/** A ship's plan, with where it is between its trips. */
export type ShipSchedule = ShipPlan & {
  /** In order. A trip takes the ship from each one to the next. */
  stays: Stay[];
  /** See `flashesToSkip`. */
  skippedFlashes: Set<number>;
};

/** Time in orbit, or out of sight beyond the galaxy. */
type Stay = {
  /** Null outside the galaxy. */
  repoId: string | null;
  from: number;
  to: number;
  place: Orbit | Outside;
};

/** A circle around a planet, which the ship goes round at a steady rate. */
type Orbit = {
  centre: Vector;
  radius: number;
  /** Two directions at right angles, both in the circle's plane. */
  along: Vector;
  across: Vector;
  /** Its angle from `along` at screen time 0. */
  angle: number;
};

/** A point level with the galaxy. Trips use the places above and below it. */
type Outside = { point: Vector; inwards: Vector };

type Motion = { position: Vector; velocity: Vector };

export function addStays(plans: ShipPlan[], positions: Map<string, Vector>): ShipSchedule[] {
  const reach = Math.max(0, ...[...positions.values()].map(([x, , z]) => Math.hypot(x, z)));
  const ships = plans.map((plan, index) => {
    const angle = index * GOLDEN_ANGLE;
    const [x, z] = [Math.cos(angle), Math.sin(angle)];
    const far = reach + systemRadius + orbitSettings.outsideDistance;
    const outside: Outside = {
      point: [x * far, 0, z * far],
      inwards: [-x, 0, -z],
    };
    return { ...plan, stays: staysOf(plan, outside) };
  });
  giveOrbits(ships, positions);
  const skipped = flashesToSkip(ships);
  return ships.map((ship, index) => ({ ...ship, skippedFlashes: skipped[index] ?? new Set() }));
}

function staysOf({ visits, leavesAt }: ShipPlan, outside: Outside) {
  const stays: Stay[] = [];
  for (const { repoId, departs, leftAt } of visits) {
    if (departs === null) continue;
    const current = stays.at(-1);
    if (current) current.to = leftAt ?? departs;
    if (!current || leftAt !== null) {
      const from = leftAt === null ? departs : leftAt + tripSeconds;
      stays.push({ repoId: null, from, to: departs, place: outside });
    }
    stays.push({ repoId, from: departs + tripSeconds, to: Infinity, place: outside });
  }
  const last = stays.at(-1);
  if (last && leavesAt !== null) {
    last.to = leavesAt;
    stays.push({ repoId: null, from: leavesAt + tripSeconds, to: Infinity, place: outside });
  }
  return stays;
}

/** Gives each stay the first orbit at its planet that no other ship is using. */
function giveOrbits(ships: { stays: Stay[] }[], positions: Map<string, Vector>) {
  const planets = new Map(
    [...positions].map(([id, centre], index) => [
      id,
      { centre, index, orbits: [] as Orbit[], freeAt: [] as number[] },
    ]),
  );
  const stays = ships.flatMap(({ stays }) => stays).filter(({ repoId }) => repoId !== null);
  // Sorting is stable, so ships that arrive together are in the history's order.
  stays.sort((a, b) => a.from - b.from);
  for (const stay of stays) {
    const planet = planets.get(stay.repoId as string);
    if (!planet) continue;
    const { centre, index, orbits, freeAt } = planet;
    let slot = 0;
    while ((freeAt[slot] ?? -Infinity) > stay.from - enterSeconds) slot++;
    freeAt[slot] = stay.to + leaveSeconds;
    stay.place = orbits[slot] ??= createOrbit(centre, index, slot);
  }
}

/**
 * Orbits are nested and tilted differently. Ships that share one are spread
 * around it, and all go at the same rate, so none ever catches another up.
 */
function createOrbit(centre: Vector, planetIndex: number, slot: number): Orbit {
  const { innermost, spacing, count, tilt } = orbitSettings;
  const ring = slot % count;
  const place = Math.floor(slot / count);
  const lean = (planetIndex + ring) * GOLDEN_ANGLE;
  const angle = ((0.4 + (0.6 * (ring + 1)) / count) * tilt * Math.PI) / 180;
  return {
    centre,
    // Skips some at first, so that a few ships are well spread out.
    radius: innermost + spacing * ((ring * 3) % count),
    along: [Math.cos(lean), 0, Math.sin(lean)],
    across: [-Math.sin(lean) * Math.cos(angle), Math.sin(angle), Math.cos(lean) * Math.cos(angle)],
    angle: (planetIndex + ring) * GOLDEN_ANGLE + spread(place) * 2 * Math.PI,
  };
}

/** 0, 1/2, 1/4, 3/4, 1/8 and so on: always in the middle of the widest gaps. */
function spread(index: number) {
  let result = 0;
  for (let share = 0.5, left = index; left > 0; share /= 2, left = Math.floor(left / 2)) {
    if (left % 2 === 1) result += share;
  }
  return result;
}

/**
 * Where a ship is at a screen time, or null when it is outside the galaxy. This
 * is worked out from the schedule alone, never from an earlier moment.
 */
export function shipAt({ person, visits, stays, skippedFlashes }: ShipSchedule, time: number): Ship | null {
  // The last stay whose trip has started.
  const index = countWhere(stays, ({ from }, i) => (stays[i - 1]?.to ?? from) <= time) - 1;
  const stay = stays[index];
  if (!stay) return null;

  if (time >= stay.from) {
    // A ship out of sight is there from the moment that it sets off.
    if (stay.repoId === null) return null;
    const started = visits[visitsStartedBy(visits, time) - 1];
    const visit = started && time < started.to ? started : null;
    const effect = visit && (visit.bombs.findLast(({ from }) => from <= time) ?? visit.burst);
    return {
      person, ...poseOf(motionAt(stay, time, index)), phase: "orbit", progress: 0, repoId: stay.repoId,
      headingFor: null, mayFlash: effect !== null && !skippedFlashes.has(effect.from), visit,
    };
  }

  const previous = stays[index - 1] as Stay;
  const { jumpsAt, entersAt } = jumpBetween(previous, stay);
  const nearestEnd = time < (jumpsAt + entersAt) / 2 ? jumpsAt : entersAt;
  const trip = { person, visit: null, headingFor: stay.repoId, mayFlash: !skippedFlashes.has(nearestEnd) };
  if (time < jumpsAt) {
    const progress = (time - previous.to) / leaveSeconds;
    const pose = poseOf(motionAt(previous, time, index - 1));
    return { ...trip, ...pose, phase: "leave", progress, repoId: previous.repoId };
  }
  if (time < entersAt) {
    const progress = (time - jumpsAt) / jumpSeconds;
    const pose = poseOf(
      jump(motionAt(previous, jumpsAt, index - 1), motionAt(stay, entersAt, index), progress),
    );
    return { ...trip, ...pose, phase: "jump", progress, repoId: null };
  }
  const progress = (time - entersAt) / enterSeconds;
  return { ...trip, ...poseOf(motionAt(stay, time, index)), phase: "enter", progress, repoId: stay.repoId };
}

export function visitsStartedBy(visits: Visit[], time: number) {
  return countWhere(visits, ({ burst }) => burst.from <= time);
}

/** `index` is the stay's place in the ship's list. */
function motionAt({ place, from, to }: Stay, time: number, index: number): Motion {
  // Trips take turns to go over and under the galaxy.
  const side = sideOf(time < from ? index : index + 1);
  if ("point" in place) {
    // It drifts in from here, or out past here.
    const { point, inwards } = place;
    const isComing = time >= to;
    const speed = isComing ? orbitSettings.outsideSpeed : -orbitSettings.outsideSpeed;
    const velocity = scale(inwards, speed);
    const start: Vector = [point[0], side * orbitSettings.outsideHeight, point[2]];
    return { position: add(start, velocity, time - (isComing ? to : from)), velocity };
  }
  if (time < from) return orbitMotion(place, time, (from - time) / enterSeconds, -1 / enterSeconds, side);
  if (time > to) return orbitMotion(place, time, (time - to) / leaveSeconds, 1 / leaveSeconds, side);
  return orbitMotion(place, time, 0, 0, side);
}

function sideOf(trip: number) {
  return trip % 2 === 0 ? -1 : 1;
}

/**
 * Leaving is the orbit itself, rising and steering up or down out of the
 * galaxy's plane. Entering is the same in reverse. `away` goes from 0 in orbit to
 * 1 at the jump, changing at `rate`. It starts gently, so there is no join to see,
 * and the ship only ever rises from its orbit, so it can't touch the planet.
 */
function orbitMotion(orbit: Orbit, time: number, away: number, rate: number, side: number): Motion {
  const { centre, radius, along, across } = orbit;
  const angle = orbit.angle + TURN_RATE * time;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const circling = add(scale(along, cos), across, sin);
  const turning = add(scale(along, -sin * TURN_RATE), across, cos * TURN_RATE);

  const rise = orbitSettings.jumpDistance - radius;
  const height = radius + rise * away * away;
  const rising = 2 * rise * away * rate;
  const climb = orbitSettings.climb * away * away * (2 - away);
  const climbing = orbitSettings.climb * away * (4 - 3 * away) * rate;

  // Steers from the orbit towards the pole, then puts the result back on a sphere.
  const steered = scale(circling, 1 - climb);
  steered[1] += climb * side;
  const steering = add(scale(turning, 1 - climb), circling, -climbing);
  steering[1] += climbing * side;
  const length = Math.hypot(...steered);
  const outwards = scale(steered, 1 / length);
  const swinging = scale(add(steering, outwards, -dot(outwards, steering)), 1 / length);
  return {
    position: add(centre, outwards, height),
    velocity: add(scale(outwards, rising), swinging, height),
  };
}

/**
 * A curve that carries on the way the ship was going, over or under the galaxy,
 * and comes in the way it will be going. Nothing else is up there, so the ship
 * can swing round freely. It starts and ends at the speed of the parts beside it.
 */
function jump(from: Motion, to: Motion, progress: number): Motion {
  const { jumpBend, jumpBendShare } = orbitSettings;
  const bend = jumpBend + jumpBendShare * Math.hypot(...add(to.position, from.position, -1));
  const [startSpeed, endSpeed] = [Math.hypot(...from.velocity), Math.hypot(...to.velocity)];
  const a = from.position;
  const b = add(a, from.velocity, bend / startSpeed);
  const d = to.position;
  const c = add(d, to.velocity, -bend / endSpeed);

  // How far along the curve, starting and ending at a pace that matches.
  const t = progress;
  const [first, last] = [startSpeed, endSpeed].map((speed) => (speed * jumpSeconds) / (3 * bend)) as [number, number];
  const s = t * t * (3 - 2 * t) + first * t * (1 - t) * (1 - t) - last * t * t * (1 - t);
  const pace =
    (6 * t * (1 - t) + first * (1 - t) * (1 - 3 * t) - last * t * (2 - 3 * t)) / jumpSeconds;

  const r = 1 - s;
  const position = add(add(add(scale(a, r * r * r), b, 3 * r * r * s), c, 3 * r * s * s), d, s * s * s);
  const slope = add(
    add(scale(add(b, a, -1), 3 * r * r), add(c, b, -1), 6 * r * s),
    add(d, c, -1),
    3 * s * s,
  );
  return { position, velocity: scale(slope, pace) };
}

/** Ships keep level with the galaxy as far as their direction allows. */
function poseOf({ position, velocity }: Motion) {
  const direction = scale(velocity, 1 / Math.hypot(...velocity));
  const up = add([0, 1, 0], direction, -direction[1]);
  const length = Math.hypot(...up);
  // Straight up or down, any way round will do.
  return { position, direction, up: length > 1e-6 ? scale(up, 1 / length) : ([1, 0, 0] as Vector) };
}

function add(a: Vector, b: Vector, amount: number): Vector {
  return [a[0] + b[0] * amount, a[1] + b[1] * amount, a[2] + b[2] * amount];
}

function scale(a: Vector, amount: number): Vector {
  return [a[0] * amount, a[1] * amount, a[2] * amount];
}

function dot(a: Vector, b: Vector) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
