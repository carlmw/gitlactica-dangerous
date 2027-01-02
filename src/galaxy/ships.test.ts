import { describe, expect, test } from "vitest";
import { type DatasetId, datasets } from "../history/datasets";
import type { History } from "../history/types";
import { DAY, HOUR, settings } from "../settings";
import { layoutPlanets, systemRadius, type Vector } from "./layout";
import { buildSchedule, galaxyAt, type Schedule, screenTimeAt } from "./schedule";
import { turnSecondsOf } from "./paths";
import { type Ship, shipAt } from "./ships";
import { tripSeconds } from "./visits";

const small = datasets.small.create();
const schedule = buildSchedule(small, { speed: 6 * HOUR, skipsQuiet: true });
const routeOf = (from: Schedule, id: string) => from.ships.find(({ person }) => person.id === id)!;
const ada = routeOf(schedule, "ada");

const minus = (a: Vector, b: Vector): Vector => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const distance = (a: Vector, b: Vector) => Math.hypot(...minus(a, b));

function ship(time: number, route = ada) {
  const found = shipAt(route, time);
  if (!found) throw new Error(`No ship at ${time}`);
  return found;
}

test("a ship appears when its first commit lands, outside the galaxy", () => {
  const { departs } = ada.visits[0]!;
  expect(shipAt(ada, departs! - 0.001)).toBeNull();
  const { position, phase, repoId } = ship(departs!);
  expect(phase).toBe("leave");
  expect(repoId).toBeNull();
  const furthest = Math.max(...[...schedule.positions.values()].map(([x, , z]) => Math.hypot(x, z)));
  expect(Math.hypot(position[0], position[2])).toBeGreaterThan(furthest + systemRadius);
});

test("a trip leaves one planet, jumps, and enters orbit at the next", () => {
  const index = ada.visits.findIndex(({ departs }, i) => i > 0 && departs !== null);
  const visit = ada.visits[index]!;
  const from = ada.visits[index - 1]!.repoId;
  const at = [-0.01, 0.1, 1.68, 2, 2.45, 2.9, 3].map((seconds) => ship(visit.departs! + seconds));
  expect(at.map(({ phase, repoId }) => [phase, repoId])).toEqual([
    ["orbit", from], ["leave", from], ["jump", null], ["jump", null],
    ["enter", visit.repoId], ["enter", visit.repoId], ["orbit", visit.repoId],
  ]);
  expect(at[2]!.progress).toBeCloseTo(0.1);
  expect(visit.burst.from).toBeCloseTo(visit.departs! + tripSeconds);
});

test("ships climb, stop, and turn on the spot before they jump", () => {
  const { leaveSeconds } = settings.ships;
  const { jumpDistance } = settings.orbits;
  const typical = buildSchedule(datasets.typical.create(), { speed: 6 * HOUR, skipsQuiet: true });
  let turned = 0;
  for (const route of typical.ships) {
    route.stays.slice(1).forEach((stay, i) => {
      const left = route.stays[i]!;
      if (!stay.repoId || !left.repoId) return;
      const jumpsAt = left.to + leaveSeconds;
      const stops = jumpsAt - turnSecondsOf(left, route.tripTo(i + 1));
      const stopped = ship(stops, route);
      expect(distance(stopped.position, typical.positions.get(left.repoId)!)).toBeCloseTo(jumpDistance);
      // It never backs round its orbit on the way up.
      for (const share of [0.1, 0.3, 0.5, 0.7, 0.9]) {
        const time = left.to + (stops - left.to) * share;
        const [before, after] = [ship(time - 0.005, route), ship(time + 0.005, route)];
        expect(dot(after.direction, minus(after.position, before.position))).toBeGreaterThan(0);
      }
      for (const share of [0.25, 0.5, 0.75, 1]) {
        const { position } = ship(stops + (jumpsAt - stops) * share, route);
        expect(distance(position, stopped.position)).toBeLessThan(1e-9);
      }
      // It comes to rest and sets off again gently, rather than all at once.
      expect(distance(ship(stops - 0.01, route).position, stopped.position)).toBeLessThan(0.02);
      expect(distance(ship(jumpsAt + 0.001, route).position, stopped.position)).toBeLessThan(0.01);
      if (distance(ship(jumpsAt, route).direction, stopped.direction) > 0.1) turned++;
    });
  }
  expect(turned).toBeGreaterThan(200);
});

test("ships climb without any sudden push, brake or swing of the nose", () => {
  const typical = buildSchedule(datasets.typical.create(), { speed: 6 * HOUR, skipsQuiet: true });
  const step = 1 / 120;
  const pushes: number[] = [];
  for (const route of typical.ships) {
    route.stays.slice(1).forEach((stay, i) => {
      const left = route.stays[i]!;
      if (!stay.repoId || !left.repoId) return;
      const stops = left.to + settings.ships.leaveSeconds - turnSecondsOf(left, route.tripTo(i + 1));
      let hardest = 0;
      // From before it leaves its orbit until after it stops.
      for (let time = left.to - 0.05; time < stops + 0.05; time += step) {
        const [a, b, c] = [time - step, time, time + step].map((each) => ship(each, route).position) as [Vector, Vector, Vector];
        hardest = Math.max(hardest, distance(minus(c, b), minus(b, a)) / step ** 2);
      }
      pushes.push(hardest);
      // Halfway up, its nose points roughly along its path. The quickest climbs are the least exact.
      const middle = (left.to + stops) / 2;
      const moved = minus(ship(middle + step, route).position, ship(middle - step, route).position);
      expect(dot(ship(middle, route).direction, moved) / Math.hypot(...moved)).toBeGreaterThan(0.6);
    });
  }
  pushes.sort((a, b) => a - b);
  // In units per second per second. Only ships with a long turn to make have to hurry.
  expect(pushes[Math.floor(pushes.length / 2)]).toBeLessThan(25);
  expect(pushes.at(-1)).toBeLessThan(65);
});

test("ships climb, face where they are going, and arrive lined up with their new orbit", () => {
  const typical = buildSchedule(datasets.typical.create(), { speed: 6 * HOUR, skipsQuiet: true });
  let count = 0;
  for (const route of typical.ships) {
    route.stays.slice(1).forEach((stay, i) => {
      const left = route.stays[i]!;
      if (!stay.repoId || !left.repoId) return;
      count++;
      const [from, to] = [typical.positions.get(left.repoId)!, typical.positions.get(stay.repoId)!];
      const jumpsAt = left.to + settings.ships.leaveSeconds;
      const jumps = ship(jumpsAt, route);
      expect(distance(jumps.position, from)).toBeGreaterThan(distance(ship(left.to, route).position, from));
      const arrives = ship(stay.from - settings.ships.enterSeconds, route);
      const joins = ship(stay.from, route);
      // It faces the edge of the orbit it is going to, so straight on just touches it.
      const way = minus(to, jumps.position);
      const ahead = dot(jumps.direction, way);
      expect(ahead).toBeGreaterThan(0);
      expect(Math.sqrt(dot(way, way) - ahead ** 2)).toBeCloseTo(distance(joins.position, to));
      expect(distance(arrives.direction, jumps.direction)).toBeLessThan(1e-6);
      expect(distance(arrives.direction, joins.direction)).toBeLessThan(1e-6);
    });
  }
  expect(count).toBeGreaterThan(200);
});

test("the visit under way is given from its burst to its end", () => {
  const visit = ada.visits.find(({ bombs }) => bombs.length > 0)!;
  expect(ship(visit.burst.from - 0.01).visit).not.toBe(visit);
  expect(ship(visit.burst.from).visit).toBe(visit);
  expect(ship(visit.to - 0.01).visit).toBe(visit);
  expect(ship(visit.to).visit).not.toBe(visit);
});

test("ships in orbit circle clear of the largest planet, inside the space kept for them", () => {
  const { burst, repoId } = ada.visits[0]!;
  const centre = schedule.positions.get(repoId)!;
  const [start, end] = [ship(burst.from), ship(burst.to)];
  for (const { position, direction, up } of [start, end]) {
    expect(distance(position, centre)).toBeGreaterThan(settings.planet.maxRadius + 0.5);
    expect(distance(position, centre)).toBeLessThan(systemRadius);
    expect(dot(direction, minus(position, centre))).toBeCloseTo(0);
    expect(dot(direction, up)).toBeCloseTo(0);
    expect(Math.hypot(...direction)).toBeCloseTo(1);
    expect(Math.hypot(...up)).toBeCloseTo(1);
  }
  expect(distance(start.position, end.position)).toBeGreaterThan(1);
});

test("an idle ship flies out of the galaxy and disappears, then comes back", () => {
  const [first, ...rest] = small.events.filter(({ authorId }) => authorId === "ada");
  const back = { ...rest.at(-1)!, time: first!.time + 40 * DAY };
  const history: History = { ...small, end: small.start + 50 * DAY, events: [first!, back] };
  const long = buildSchedule(history, { speed: DAY, skipsQuiet: false });
  const route = routeOf(long, "ada");
  const leaves = screenTimeAt(long, first!.time + 14 * DAY);
  expect(ship(leaves - 0.01, route).phase).toBe("orbit");
  expect(ship(leaves + 0.01, route).phase).toBe("leave");
  const gone = ship(leaves + tripSeconds - 0.01, route);
  const reach = Math.max(...[...long.positions.values()].map(([x, , z]) => Math.hypot(x, z)));
  expect(Math.hypot(gone.position[0], gone.position[2])).toBeGreaterThan(reach + systemRadius);
  expect(dot(gone.direction, gone.position)).toBeGreaterThan(0);
  expect(shipAt(route, leaves + tripSeconds)).toBeNull();
  const returning = ship(route.visits[1]!.departs! + 0.01, route);
  expect(dot(returning.direction, returning.position)).toBeLessThan(0);
});

test("bots are told apart, and everybody has one ship", () => {
  const { ships } = galaxyAt(schedule, schedule.duration);
  expect(ships.map(({ person }) => [person.id, person.kind])).toEqual([
    ["ada", "human"], ["tom", "human"], ["priya", "human"], ["bot", "bot"],
  ]);
});

/** A hundred people who all commit to one repo at one moment. */
function crowd(count: number): History {
  const people = Array.from({ length: count }, (_, i) => ({ ...small.people[0]!, id: `p${i}` }));
  const events = people.map(({ id }, i) => ({
    ...small.events[0]!, id: `c${String(i).padStart(3, "0")}`, authorId: id,
  }));
  return { ...small, viewerId: null, people, events };
}

describe("ships that share a planet", () => {
  const closest = (from: Schedule) => {
    let nearest = Infinity;
    const start = from.actions[0]!.actsAt;
    for (let time = start; time < start + 12; time += 0.05) {
      const { ships } = galaxyAt(from, time);
      ships.forEach((a, i) => {
        for (const b of ships.slice(i + 1)) nearest = Math.min(nearest, distance(a.position, b.position));
      });
    }
    return nearest;
  };
  const pace = { speed: HOUR, skipsQuiet: true };

  test("each have their own orbit, up to eight", () => {
    const eight = buildSchedule(crowd(8), pace);
    const time = eight.actions[0]!.actsAt;
    const centre = eight.positions.get("api")!;
    const heights = galaxyAt(eight, time).ships.map(({ position }) => distance(position, centre));
    expect(new Set(heights.map((height) => height.toFixed(2))).size).toBe(8);
    expect(closest(eight)).toBeGreaterThan(0.2);
  });

  test("never meet, even when there are a hundred", () => {
    expect(closest(buildSchedule(crowd(100), pace))).toBeGreaterThan(0.2);
  });
});

/**
 * The most that may change outside a jump, per second: units for position, and
 * radians for direction and up. Real ships reach about 14, 4.8 and 5.
 */
const FASTEST = 16;
const SHARPEST_TURN = 5;
const FASTEST_ROLL = 9;
const STEP = 1 / 240;

type Look = (time: number) => Pick<Ship, "position" | "direction" | "up" | "phase"> | null;

/** Everything wrong with a path between two times. */
function faultsIn(look: Look, from: number, to: number, planets: Vector[]) {
  const faults: string[] = [];
  let previous = look(from);
  const steps = Math.ceil((to - from) / STEP);
  for (let i = 1; i <= steps; i++) {
    const time = from + i * STEP;
    const next = look(time);
    if (next) {
      const { position, direction, up } = next;
      if (![...position, ...direction, ...up].every(Number.isFinite)) faults.push(`not a number at ${time}`);
      for (const planet of planets) {
        // Room for half a ship as well.
        if (distance(position, planet) < settings.planet.maxRadius + 0.4) faults.push(`planet at ${time}`);
      }
      // Steps into and out of a jump count, so that it has to start and end where the ship is.
      if (previous && !(previous.phase === "jump" && next.phase === "jump")) {
        if (distance(position, previous.position) > FASTEST * STEP) faults.push(`position at ${time}`);
        if (distance(direction, previous.direction) > SHARPEST_TURN * STEP) faults.push(`direction at ${time}`);
        if (distance(up, previous.up) > FASTEST_ROLL * STEP) faults.push(`up at ${time}`);
      }
    }
    previous = next;
  }
  return faults;
}

describe("the checks on paths notice", () => {
  const planets = [...schedule.positions.values()];
  const visit = ada.visits.filter(({ departs }) => departs !== null)[2]!;
  const from = visit.departs! - 0.5;
  const to = visit.departs! + tripSeconds + 0.5;
  const after = visit.departs! + 0.3;
  const faults = (change: (ship: Ship, time: number) => Partial<Ship>) =>
    faultsIn((time) => {
      const real = ship(time);
      return { ...real, ...change(real, time) };
    }, from, to, planets).map((fault) => fault.split(" ")[0]);

  test("nothing wrong with a real one", () => expect(faults(() => ({}))).toEqual([]));

  test("a small jump in position", () => {
    expect(faults(({ position: [x, y, z] }, time) => (time > after ? { position: [x + 0.12, y, z] } : {}))).toEqual([
      "position",
    ]);
  });

  test("a small sudden turn", () => {
    const turn = 0.04;
    expect(
      faults(({ direction: [x, y, z] }, time) =>
        time > after
          ? { direction: [x * Math.cos(turn) - z * Math.sin(turn), y, x * Math.sin(turn) + z * Math.cos(turn)] }
          : {},
      ),
    ).toEqual(["direction"]);
  });

  test("a jump that doesn't start or end where the ship is", () => {
    expect(
      faults(({ position: [x, y, z], phase }) => (phase === "jump" ? { position: [x, y + 0.2, z] } : {})),
    ).toEqual(["position", "position"]);
  });

  test("a path through a planet", () => {
    const centre = schedule.positions.get(visit.repoId)!;
    expect(
      new Set(faults(({ position, phase }) => (phase === "orbit" ? { position: position.map(
        (value, axis) => centre[axis]! + ((value - centre[axis]!) * 3.3) / distance(position, centre),
      ) as Vector } : {}))),
    ).toContain("planet");
  });
});

/** Set this to 1e9 to check every last trip, which takes a few minutes. */
const MOST_TRIPS = 600;

const cases = (["small", "typical", "stress"] as const).flatMap((id) =>
  settings.playback.speeds.flatMap(({ id: speedId, perSecond: speed }) =>
    [true, false].map((skipsQuiet) => ({ id, speedId, speed, skipsQuiet })),
  ),
).map((each, index) => ({ ...each, index }));
const histories = Object.fromEntries(
  (["small", "typical", "stress"] as const).map((id) => [id, datasets[id].create()]),
) as Record<DatasetId, History>;

describe.each(cases)("$id at $speedId per second, skipping: $skipsQuiet", ({ id, speed, skipsQuiet, index }) => {
  const built = buildSchedule(histories[id], { speed, skipsQuiet });
  const planets = [...built.positions.values()];

  test("ships move smoothly outside the jump, and never pass through a planet", () => {
    const trips = built.ships.flatMap((route) => [
      ...route.visits.flatMap(({ departs }) => (departs === null ? [] : [{ route, departs }])),
      ...route.visits.flatMap(({ leftAt }) => (leftAt === null ? [] : [{ route, departs: leftAt }])),
      ...(route.leavesAt === null ? [] : [{ route, departs: route.leavesAt }]),
    ]);
    expect(trips.length).toBeGreaterThan(5);
    // Every trip in the smaller datasets. In the largest, a different part of them each time.
    const every = Math.max(Math.ceil(trips.length / MOST_TRIPS), 1);
    const checked = trips.filter((_, trip) => trip % every === index % every);
    expect(checked.length).toBeGreaterThanOrEqual(Math.min(trips.length, MOST_TRIPS / 2) - 1);
    const faults = checked.flatMap(({ route, departs }) =>
      faultsIn((time) => shipAt(route, time), departs - 0.1, departs + tripSeconds + 0.1, planets),
    );
    expect(faults).toEqual([]);
  });

  // The rest of the time ships are in orbit, which takes too long to check everywhere.
  if (id !== "small") return;
  test("nor does anything go wrong between trips", () => {
    const faults = built.ships.flatMap((route) => faultsIn((time) => shipAt(route, time), 0, built.duration, planets));
    expect(faults).toEqual([]);
  });
});

test("every planet in every dataset has room for the paths beside it", () => {
  for (const { repos } of Object.values(histories)) {
    const centres = [...layoutPlanets(repos).values()];
    centres.forEach((a, i) => {
      for (const b of centres.slice(i + 1)) expect(distance(a, b)).toBeGreaterThan(2 * systemRadius);
    });
  }
});
