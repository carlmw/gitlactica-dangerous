import { settings } from "../settings";
import { countWhere } from "./search";
import type { ShipSchedule } from "./ships";

const { leaveSeconds, enterSeconds, burstSeconds, bombSeconds } = settings.ships;
const { travelShare, bomb } = settings.beams;
const { mostPerSecond } = settings.flashes;

/** When a flash finishes getting brighter, and when it starts to fade. */
export type Flash = { brightAt: number; fadesAt: number };

/** When a burst's code starts and stops landing at full brightness. See `landingAt`. */
const LANDING = { brightAt: travelShare * 1.5 * burstSeconds, fadesAt: (1 - travelShare / 2) * burstSeconds };
/** A bomb's ring is brightest halfway through. See `bombMotionAt`. */
const RING = ((bomb.landShare + 1) / 2) * bombSeconds;

type Plan = Pick<ShipSchedule, "visits" | "stays">;
type Kind = "bomb" | "jump" | "landing";
/** `start` is when its jump end, burst or bomb starts, which tells a ship's flashes apart. */
type PlannedFlash = { kind: Kind; repoId: string; start: number; flash: Flash };

/** When a jump between two stays starts and ends. Each end has a flash. */
export function jumpBetween(from: { to: number }, to: { from: number }) {
  return { jumpsAt: from.to + leaveSeconds, entersAt: to.from - enterSeconds };
}

/**
 * The flashes each ship has to leave out, so that no planet has more than three in
 * any second. Each is known by when its jump end, burst or bomb starts.
 *
 * It is worked out from the schedule alone, so a moment always looks the same.
 * Flashes outside the galaxy aren't near anything, and one ship by itself never
 * comes close to the limit.
 */
export function flashesToSkip(ships: Plan[]): Set<number>[] {
  const plans = ships.map(flashesOf);
  const planets = new Map<string, Record<Kind, Flash[]>>();
  for (const { kind, repoId, flash } of plans.flat()) {
    let planet = planets.get(repoId);
    if (!planet) planets.set(repoId, (planet = { bomb: [], jump: [], landing: [] }));
    planet[kind].push(flash);
  }
  const kept = new Set<Flash>();
  for (const { bomb, jump, landing } of planets.values()) {
    // The most important first, because those are the last to be left out.
    for (const flash of keepApart([bomb, jump, landing])) kept.add(flash);
  }
  return plans.map((plan) => new Set(plan.filter(({ flash }) => !kept.has(flash)).map(({ start }) => start)));
}

function flashesOf({ visits, stays }: Plan): PlannedFlash[] {
  const flashes: PlannedFlash[] = [];
  const brief = (at: number): Flash => ({ brightAt: at, fadesAt: at });
  for (const { repoId, burst: { from: start }, bombs } of visits) {
    const flash = { brightAt: start + LANDING.brightAt, fadesAt: start + LANDING.fadesAt };
    flashes.push({ kind: "landing", repoId, start, flash });
    for (const { from } of bombs) flashes.push({ kind: "bomb", repoId, start: from, flash: brief(from + RING) });
  }
  for (let i = 1; i < stays.length; i++) {
    const [from, to] = [stays[i - 1], stays[i]];
    if (!from || !to) continue;
    const { jumpsAt, entersAt } = jumpBetween(from, to);
    if (from.repoId !== null) flashes.push({ kind: "jump", repoId: from.repoId, start: jumpsAt, flash: brief(jumpsAt) });
    if (to.repoId !== null) flashes.push({ kind: "jump", repoId: to.repoId, start: entersAt, flash: brief(entersAt) });
  }
  return flashes;
}

/**
 * Chooses which flashes to keep. Those in an earlier group are chosen first. There is never a second in which too many become bright,
 * or in which too many start to fade, which is what you see playing backwards.
 *
 * Flashes at exactly the same time count as one, because that is how they look.
 */
export function keepApart(groups: Flash[][]): Set<Flash> {
  const kept = new Set<Flash>();
  const bright: number[] = [];
  const fading: number[] = [];
  for (const flashes of groups) {
    for (const flash of flashes.toSorted((a, b) => a.brightAt - b.brightAt)) {
      const { brightAt, fadesAt } = flash;
      if (!hasRoom(bright, brightAt) || !hasRoom(fading, fadesAt)) continue;
      insert(bright, brightAt);
      insert(fading, fadesAt);
      kept.add(flash);
    }
  }
  return kept;
}

const placeOf = (times: number[], time: number) => countWhere(times, (other) => other <= time);

function insert(times: number[], time: number) {
  const place = placeOf(times, time);
  if (times[place - 1] !== time) times.splice(place, 0, time);
}

/** Whether a time can be added without making any second too full. */
function hasRoom(times: number[], time: number) {
  const place = placeOf(times, time);
  if (times[place - 1] === time) return true;
  for (let first = Math.max(place - mostPerSecond, 0); first <= place; first++) {
    const [from, to] = [times[first], times[first + mostPerSecond - 1]];
    if (from === undefined || to === undefined) break;
    if (Math.max(to, time) - Math.min(from, time) <= 1) return false;
  }
  return true;
}
