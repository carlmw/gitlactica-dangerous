import { ease } from "../ease";
import { settings } from "../settings";
import { GOLDEN_ANGLE, systemRadius, type Vector } from "./layout";
import { add, cross, dot, lengthOf, scale, unit } from "./vectors";

const { orbits: orbitSettings, ships: shipSettings } = settings;
const { leaveSeconds, jumpSeconds, enterSeconds } = shipSettings;

const TURN_RATE = (2 * Math.PI) / orbitSettings.period;
const UP: Vector = [0, 1, 0];
/** The star, in the middle of the galaxy. */
const STAR: Vector = [0, 0, 0];

/** Time in orbit, or out of sight beyond the galaxy. */
export type Stay = {
  /** Null outside the galaxy. */
  repoId: string | null;
  from: number;
  to: number;
  /** Null outside the galaxy. */
  orbit: Orbit | null;
};

/** A circle around a planet, which the ship goes round at a steady rate. */
export type Orbit = {
  centre: Vector;
  radius: number;
  /** Two directions at right angles, both in the circle's plane. */
  along: Vector;
  across: Vector;
  /** Its angle from `along` at screen time 0. */
  angle: number;
};

/** How a ship gets from one stay to the next. */
export type Trip = {
  /** Where the jump starts and ends. */
  start: Vector;
  end: Vector;
  /** The way the ship faces at both ends of the jump. */
  heading: Vector;
  /** How far round its planet the ship goes as it climbs, in radians. */
  sweep: number;
  /**
   * How long it then spends turning on the spot. Small turns leave longer for the
   * climb. Worked out when it is first needed: see `turnSecondsOf`.
   */
  turnSeconds: number | null;
  /** How far the jump bends to miss things. Worked out when it is first needed. */
  bend: Vector | null;
};

/** Where a ship is and the way its nose points, which isn't always the way it is moving. */
export type Pose = { position: Vector; direction: Vector };

type Place = {
  centre: Vector;
  rank: number;
  /** Other planets close enough to be in the way of ships arriving. */
  neighbours: Vector[];
  /** The ships in each ring of orbits, and when each orbit is free. */
  rings: Stay[][];
  freeAt: number[];
};

/** Gives the trip that takes a ship to one of its stays, and settles that stay's orbit. The first stay has no trip. */
export type TripTo = (ship: number, stay: number) => Trip;

/**
 * Plans trips, and gives each stay the orbit that its ship can slide straight
 * into, which is filled in.
 *
 * A long history has thousands of trips, so they are only planned as far as
 * anybody has looked. They are always planned in the order that they end,
 * so looking somewhere else first never changes them.
 */
export function createTripPlan(ships: { stays: Stay[] }[], positions: Map<string, Vector>): TripTo {
  const places = new Map<string, Place>(
    [...positions].map(([id, centre], rank) => {
      const neighbours = [...positions.values()].filter(
        (other) => other !== centre && lengthOf(add(other, centre, -1)) < RUN_IN + systemRadius,
      );
      return [id, { centre, rank, neighbours, rings: [], freeAt: [] }];
    }),
  );
  const reach = Math.max(0, ...[...positions.values()].map(([x, , z]) => Math.hypot(x, z)));
  const trips: Trip[][] = ships.map(() => []);
  const arrivals = ships.flatMap(({ stays }, ship) => stays.map((stay, index) => ({ stay, ship, index })));
  // Each trip starts from the orbit before it, which began earlier. Sorting is
  // stable, so ships that arrive together are in the history's order.
  arrivals.sort((a, b) => a.stay.from - b.stay.from);
  let planned = 0;

  function planNext() {
    const { stay, ship, index } = arrivals[planned++] as (typeof arrivals)[number];
    const { stays } = ships[ship] as { stays: Stay[] };
    const previous = stays[index - 1];
    if (!previous) return; // It starts out of sight.
    const outside = outsideFor(ship, reach);
    const place = stay.repoId === null ? undefined : places.get(stay.repoId);
    const after = stays[index + 1];
    const next = after && (after.repoId === null ? outside : positions.get(after.repoId));
    const leftBehind = places.get(previous.repoId ?? "")?.neighbours ?? [];
    const trip = place
      ? arriveAt(place, stay, previous, leftBehind, outside, next)
      : leaveFor(outside, previous, leftBehind);
    (trips[ship] as Trip[])[index - 1] = trip;
  }

  return (ship, stay) => {
    const known = trips[ship] as Trip[];
    while (!known[stay - 1]) planNext();
    return known[stay - 1] as Trip;
  };
}

/** Each ship comes from its own direction, and goes back that way. */
function outsideFor(ship: number, reach: number): Vector {
  const { outsideDistance, outsideHeight } = orbitSettings;
  const angle = ship * GOLDEN_ANGLE;
  const far = reach + systemRadius + outsideDistance;
  return [Math.cos(angle) * far, outsideHeight, Math.sin(angle) * far];
}

/** A trip out of the galaxy. */
function leaveFor(end: Vector, from: Stay, leftBehind: Vector[]): Trip {
  const { sweep, start } = departureFor(from, end, leftBehind, end);
  const heading = unit(add(end, start, -1));
  return { start, end, heading, sweep, turnSeconds: null, bend: null };
}

/** Chooses an orbit for a stay, and the trip that leads straight into it. */
function arriveAt(
  place: Place,
  stay: Stay,
  from: Stay,
  leftBehind: Vector[],
  outside: Vector,
  next: Vector | undefined,
): Trip {
  const { innermost, spacing, count, tilt, approach } = orbitSettings;
  const { centre, rank, neighbours, rings, freeAt } = place;
  let slot = 0;
  while ((freeAt[slot] ?? -Infinity) > stay.from - enterSeconds) slot++;
  freeAt[slot] = stay.to + leaveSeconds;

  // The first ships get a height each. Later ones share, and have to keep apart.
  const ring = slot % count;
  const radius = innermost + spacing * ((ring * 3) % count);
  const sharing = ((rings[ring] ??= []) as Stay[]).filter(({ to }) => to + leaveSeconds > stay.from - enterSeconds);
  rings[ring] = sharing;
  sharing.push(stay);
  const others = sharing.slice(0, -1);

  const { sweep, start } = departureFor(from, centre, leftBehind, outside);
  const lean = (((0.4 + (0.6 * (ring + 1)) / count) * tilt * Math.PI) / 180) * ((rank + ring) % 2 ? 1 : -1);
  const leans = others.length > 0 ? CROWDED_LEANS : [lean, -lean];
  const choices: Choice[] = [];
  const tangent = tangentsFrom(start, centre, radius, stay.from);
  const onwards = next && unit(add(next, centre, -1));
  for (const each of leans) {
    for (const side of [1, -1]) {
      const choice = tangent(side, each);
      const gap = others.reduce((least, other) => Math.min(least, closest(choice.orbit, other.orbit as Orbit)), Infinity);
      // Less turning before the next jump is better, but keeping apart comes first.
      const turn = onwards ? turnBefore(choice.orbit, stay.to, onwards) : 0;
      choices.push({ ...choice, score: gap < orbitSettings.keepApart ? 100 - gap : turn });
    }
  }
  choices.sort((a, b) => a.score - b.score);
  const isClear = ({ orbit, heading, score }: Choice) => {
    if (score >= 100 - orbitSettings.keepApart) return false;
    const runIn = scale(heading, RUN_IN);
    const begins = add(add(centre, orbit.along, radius), runIn, -1);
    return neighbours.every((other) => distanceToLine(other, begins, runIn) >= orbitSettings.missPlanet);
  };
  const { orbit, heading } = choices.find(isClear) ?? (choices[0] as Choice);
  stay.orbit = orbit;
  const joins = add(centre, orbit.along, radius);
  return { start, end: add(joins, heading, -approach), heading, sweep, turnSeconds: null, bend: null };
}

type Choice = { orbit: Orbit; heading: Vector; score: number };

/** The length of the first and last parts of a trip, where a jump has no room to bend. */
const RUN_IN = 20;

/** How far orbits lean when several ships share a height, in radians. */
const CROWDED_LEANS = Array.from({ length: 9 }, (_, i) => ((i - 4) / 4) * 0.9);

/**
 * Gives the orbits that a straight line from `start` just touches, each joined
 * where they touch at time `at`. `side` is which side of the planet it passes.
 */
function tangentsFrom(start: Vector, centre: Vector, radius: number, at: number) {
  const towards = add(centre, start, -1);
  const distance = lengthOf(towards);
  const ahead = scale(towards, 1 / distance);
  const level = unit(cross(ahead, UP));
  const upright = cross(level, ahead);
  const sine = radius / distance;
  const cosine = Math.sqrt(1 - sine * sine);
  const angle = -TURN_RATE * at;
  return (side: number, lean: number) => {
    const sideways = add(scale(level, Math.cos(lean) * side), upright, Math.sin(lean));
    const along = add(scale(sideways, cosine), ahead, -sine);
    const heading = add(scale(ahead, cosine), sideways, sine);
    const orbit: Orbit = { centre, radius, along, across: heading, angle };
    return { orbit, heading };
  };
}

/** How close two ships ever get in orbits of the same size, going round for ever. */
function closest(a: Orbit, b: Orbit) {
  const [cosA, sinA, cosB, sinB] = [Math.cos(a.angle), Math.sin(a.angle), Math.cos(b.angle), Math.sin(b.angle)];
  let uu = 0;
  let vv = 0;
  let uv = 0;
  // The gap between them, now and a quarter of the way round, one axis at a time.
  for (let axis = 0; axis < 3; axis++) {
    const [alongA, acrossA] = [a.along[axis] as number, a.across[axis] as number];
    const [alongB, acrossB] = [b.along[axis] as number, b.across[axis] as number];
    const u = (alongA * cosA + acrossA * sinA) * a.radius - (alongB * cosB + acrossB * sinB) * b.radius;
    const v = (acrossA * cosA - alongA * sinA) * a.radius - (acrossB * cosB - alongB * sinB) * b.radius;
    uu += u * u;
    vv += v * v;
    uv += u * v;
  }
  const half = (uu - vv) / 2;
  return Math.sqrt(Math.max((uu + vv) / 2 - Math.sqrt(half * half + uv * uv), 0));
}

/** How far a ship would have to turn to face `onwards`, if it left this orbit at `time`. */
function turnBefore({ along, across, angle }: Orbit, time: number, onwards: Vector) {
  const turned = angle + TURN_RATE * time + SWEEPS[0];
  const facing = Math.cos(turned) * dot(across, onwards) - Math.sin(turned) * dot(along, onwards);
  return Math.acos(Math.min(Math.max(facing, -1), 1));
}

/**
 * How far round ships may go as they climb, in radians, in the order to try them.
 * All are far enough for a smooth climb.
 */
const SWEEPS = [0.5, 0.6, 0.4, 0.7, 0.3, 0.8, 0.9, 1, 1.1, 1.2] as const;

/** Where a ship jumps from: the first sweep that gives a ship a run at `target` without a planet in the way, or the best there is. */
function departureFor(from: Stay, target: Vector, neighbours: Vector[], outside: Vector) {
  const { orbit } = from;
  if (!orbit) return { sweep: 0, start: outside };
  let best = { sweep: 0, start: outside, clearance: -Infinity };
  for (const sweep of SWEEPS) {
    const start = add(orbit.centre, turnedBy(orbit, TURN_RATE * from.to + sweep).outwards, orbitSettings.jumpDistance);
    const line = unit(add(target, start, -1));
    const inwards = add(orbit.centre, start, -1);
    const along = dot(inwards, line);
    const beside = along <= 0 ? Infinity : lengthOf(add(inwards, line, -along));
    // The rest takes longer to work out, and can only make this one worse.
    if (beside <= best.clearance) continue;
    const runOut = scale(line, RUN_IN);
    const isBlocked = neighbours.some(
      // The planet it is going to is meant to be there.
      (other) => other !== target && distanceToLine(other, start, runOut) < orbitSettings.missPlanet,
    );
    const clearance = isBlocked ? Math.min(beside, orbitSettings.clearRun) - 1 : beside;
    if (clearance <= best.clearance) continue;
    // After a long turn there isn't time to go far round without rushing.
    if (sweep > orbitSettings.sharpestSweep * (leaveSeconds - turnSecondsFor(from, sweep, line))) continue;
    // The line may end up to one side of `target`, in an orbit around it.
    if (clearance > orbitSettings.clearRun) return { sweep, start };
    best = { sweep, start, clearance };
  }
  return best;
}

/** How long a ship needs to turn from the end of its climb to the way it will jump. */
function turnSecondsFor({ orbit, to }: Stay, sweep: number, heading: Vector) {
  if (!orbit) return 0;
  const { onwards } = turnedBy(orbit, TURN_RATE * to + sweep);
  const turn = Math.hypot(wrap(yawOf(heading) - yawOf(onwards)), pitchOf(heading) - pitchOf(onwards));
  return Math.max((1.5 * turn) / orbitSettings.sharpestTurn, orbitSettings.leastTurnSeconds);
}

/** How long a ship spends turning on the spot before a trip's jump. */
export function turnSecondsOf(from: Stay, trip: Trip) {
  return (trip.turnSeconds ??= turnSecondsFor(from, trip.sweep, trip.heading));
}

/** The directions away from the planet and along the orbit, when a ship has gone `round` it. */
function turnedBy({ along, across, angle }: Orbit, round: number) {
  const [cos, sin] = [Math.cos(angle + round), Math.sin(angle + round)];
  const outwards: Vector = [
    along[0] * cos + across[0] * sin, along[1] * cos + across[1] * sin, along[2] * cos + across[2] * sin,
  ];
  const onwards: Vector = [
    along[0] * -sin + across[0] * cos, along[1] * -sin + across[1] * cos, along[2] * -sin + across[2] * cos,
  ];
  return { outwards, onwards };
}

/** A ship in orbit. */
export function inOrbit({ centre, radius, along, across, angle }: Orbit, time: number): Pose {
  const turned = angle + TURN_RATE * time;
  const [cos, sin] = [Math.cos(turned), Math.sin(turned)];
  return {
    position: add(centre, add(scale(along, cos), across, sin), radius),
    direction: add(scale(along, -sin), across, cos),
  };
}

/**
 * Spirals up to a higher orbit in the same plane, nose first, and levels out as it
 * stops there. `progress` goes from 0 to 1, and takes `seconds`.
 */
function climb(orbit: Orbit, departs: number, progress: number, seconds: number, sweep: number): Pose {
  const rise = orbitSettings.jumpDistance - orbit.radius;
  const left = 1 - progress;
  const share = progress ** 3 * (10 - 15 * progress + 6 * progress * progress);
  const quickening = 30 * (progress * left) ** 2;
  // It sets off at the speed of its orbit. Neither end has any sudden push or brake.
  const coasting = TURN_RATE * seconds;
  const round = sweep * share + coasting * progress * left ** 3 * (1 + 3 * progress);
  const roundRate = sweep * quickening + coasting * left * left * (1 - 3 * progress) * (1 + 5 * progress);
  const height = orbit.radius + rise * share;
  const { outwards, onwards } = turnedBy(orbit, TURN_RATE * departs + round);
  // A quick climb leans less, because its nose would have to go up and down too fast.
  const most = Math.min(seconds / orbitSettings.fullLeanSeconds, 1) * (1 - ease(progress));
  const lean = progress < 1 ? Math.atan2(rise * quickening, height * roundRate) * most : 0;
  return {
    position: add(orbit.centre, outwards, height),
    direction: add(scale(onwards, Math.cos(lean)), outwards, Math.sin(lean)),
  };
}

/** Climbs to a higher orbit, stops dead, then turns on the spot to face the way it will jump. */
export function leaving(from: Stay, trip: Trip, progress: number): Pose {
  const { orbit, to } = from;
  const { start, heading, sweep } = trip;
  if (!orbit) {
    // It drifts in, already facing the right way.
    const left = (1 - progress) * leaveSeconds * orbitSettings.outsideSpeed;
    return { position: add(start, heading, -left), direction: heading };
  }
  const seconds = progress * leaveSeconds;
  const turnSeconds = turnSecondsOf(from, trip);
  const climbSeconds = leaveSeconds - turnSeconds;
  const climbed = climb(orbit, to, Math.min(seconds / climbSeconds, 1), climbSeconds, sweep);
  if (seconds <= climbSeconds) return climbed;
  const { direction } = climbed;
  const share = ease((seconds - climbSeconds) / turnSeconds);
  const yaw = yawOf(direction) + wrap(yawOf(heading) - yawOf(direction)) * share;
  const pitch = pitchOf(direction) + (pitchOf(heading) - pitchOf(direction)) * share;
  return {
    position: climbed.position,
    direction: [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)],
  };
}

const yawOf = (direction: Vector) => Math.atan2(direction[0], direction[2]);
const pitchOf = (direction: Vector) => Math.asin(Math.min(Math.max(direction[1], -1), 1));
const wrap = (angle: number) => angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI));

/** Slows down along a straight line, until it is in orbit or out of sight. */
export function entering({ orbit }: Stay, { end, heading }: Trip, progress: number): Pose {
  const { approach, outsideSpeed } = orbitSettings;
  if (!orbit) {
    return { position: add(end, heading, progress * enterSeconds * outsideSpeed), direction: heading };
  }
  const left = 1 - progress;
  const steady = orbit.radius * TURN_RATE * enterSeconds;
  return {
    position: add(end, heading, approach - steady * left - (approach - steady) * left * left),
    direction: heading,
  };
}

/** Nearly a straight line, which starts from rest and ends at the speed of the part after it. */
export function jumping(from: Stay, to: Stay, trip: Trip, progress: number, obstacles: Iterable<Vector>): Pose {
  const { heading } = trip;
  const straight = straightJump(from, to, trip);
  trip.bend ??= bendFor(trip, straight.positionAt, obstacles, [from.orbit?.centre, to.orbit?.centre]);
  const pace = straight.paceAt(progress);
  return {
    position: add(straight.positionAt(progress), trip.bend, bulge(progress)),
    direction: pace > 1e-6 ? unit(add(scale(heading, pace), trip.bend, bulging(progress))) : heading,
  };
}

/** A jump without its bend. Both functions take its progress, from 0 to 1. */
function straightJump(from: Stay, to: Stay, { start, end, heading }: Trip) {
  const { outsideSpeed, approach } = orbitSettings;
  const before = from.orbit ? 0 : outsideSpeed;
  const after = to.orbit ? (2 * approach) / enterSeconds - to.orbit.radius * TURN_RATE : outsideSpeed;
  const line = add(end, start, -1);
  const length = lengthOf(line);
  return {
    positionAt(t: number) {
      const first = t * (1 - t) * (1 - t) * jumpSeconds;
      const last = t * t * (1 - t) * jumpSeconds * after;
      return add(add(start, line, ease(t)), heading, first * before - last);
    },
    paceAt: (t: number) => 6 * t * (1 - t) * length
      + before * jumpSeconds * (1 - t) * (1 - 3 * t) - after * jumpSeconds * t * (2 - 3 * t),
  };
}

/** From 0 up to 1 and back. It starts and stops so gently that the ends still line up. */
function bulge(t: number) {
  return 256 * (t * (1 - t)) ** 4;
}

/** How fast `bulge` changes. */
function bulging(t: number) {
  return 1024 * (t * (1 - t)) ** 3 * (1 - 2 * t);
}

/**
 * The smallest bend that misses every planet and the star, and by plenty if that
 * is easy. Over the top is best. `ends` are the planets that it goes between,
 * which it can't keep as far from.
 */
function bendFor(
  { start, end, heading }: Trip,
  positionAt: (t: number) => Vector,
  obstacles: Iterable<Vector>,
  ends: (Vector | undefined)[],
): Vector {
  const { bends, missPlanet, missStar, wideBerth, easyBend } = orbitSettings;
  const line = add(end, start, -1);
  const most = Math.max(...bends);
  // Only what is near enough to the straight line to matter for any bend.
  const inWay = [...obstacles]
    .map((centre) => ({ centre, miss: missPlanet, berth: ends.includes(centre) ? missPlanet : wideBerth }))
    .concat({ centre: STAR, miss: missStar, berth: missStar })
    .filter(({ centre, berth }) => distanceToLine(centre, start, line) < berth + most);
  const isStraight = inWay.every(({ centre, berth }) => distanceToLine(centre, start, line) > berth);
  if (isStraight) return [0, 0, 0];
  const points = Array.from({ length: 30 }, (_, i) => ({ place: positionAt((i + 1) / 30), share: bulge((i + 1) / 30) }));
  /** The least room to spare, beyond how far it must stay and how far it should. Stops early if `isWorse`. */
  const roomFor = ([bx, by, bz]: Vector, isWorse: (must: number, should: number) => boolean) => {
    let [must, should] = [Infinity, Infinity];
    let [x, y, z] = start;
    for (const { place, share } of points) {
      // The whole way between points, which are far apart in the middle of a long jump.
      const [dx, dy, dz] = [place[0] + bx * share - x, place[1] + by * share - y, place[2] + bz * share - z];
      const squared = dx * dx + dy * dy + dz * dz;
      for (const { centre, miss, berth } of inWay) {
        const [ox, oy, oz] = [centre[0] - x, centre[1] - y, centre[2] - z];
        const along = Math.min(Math.max((ox * dx + oy * dy + oz * dz) / squared, 0), 1);
        const [ex, ey, ez] = [ox - dx * along, oy - dy * along, oz - dz * along];
        const distance = Math.sqrt(ex * ex + ey * ey + ez * ez);
        must = Math.min(must, distance - miss);
        should = Math.min(should, distance - berth);
      }
      if (isWorse(must, should)) break;
      x += dx;
      y += dy;
      z += dz;
    }
    return { must, should };
  };

  const sideways = unit(cross(heading, UP));
  const over = cross(sideways, heading);
  let best = { bend: [0, 0, 0] as Vector, ...roomFor([0, 0, 0], () => false) };
  const isWorse = (must: number, should: number) => should < 0 && (best.must >= 0 || must <= best.must);
  for (const size of bends) {
    if (best.should >= 0 || (best.must >= 0 && size > easyBend)) break;
    for (const eighth of [0, 4, 2, 6, 1, 7, 3, 5]) {
      const angle = (eighth * Math.PI) / 4;
      const bend = scale(add(scale(over, Math.cos(angle)), sideways, Math.sin(angle)), size);
      const room = roomFor(bend, isWorse);
      if (room.should >= 0) return bend;
      if (room.must > best.must && best.must < 0) best = { bend, ...room };
    }
  }
  return best.bend;
}

/**
 * How far a point is from the nearest part of a line that stops at both ends.
 * Planning calls this so often that it avoids Math.hypot and unpacking vectors,
 * which are much slower.
 */
function distanceToLine(point: Vector, start: Vector, line: Vector) {
  const x = point[0] - start[0];
  const y = point[1] - start[1];
  const z = point[2] - start[2];
  const share = Math.min(Math.max((x * line[0] + y * line[1] + z * line[2]) / dot(line, line), 0), 1);
  const ex = x - line[0] * share;
  const ey = y - line[1] * share;
  const ez = z - line[2] * share;
  return Math.sqrt(ex * ex + ey * ey + ez * ez);
}
