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
/** The most important first, because those are the last to be left out. */
type Groups = [bombs: Flash[], jumps: Flash[], landings: Flash[]];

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
  const planets = new Map<string, Groups>();
  for (const ship of ships) {
    eachFlash(ship, (repoId, group, _start, flash) => {
      let groups = planets.get(repoId);
      if (!groups) planets.set(repoId, (groups = [[], [], []]));
      groups[group].push(flash);
    });
  }
  const kept = new Map([...planets].map(([repoId, groups]) => [repoId, keepApart(groups)]));
  return ships.map((ship) => {
    const skipped = new Set<number>();
    eachFlash(ship, (repoId, _group, start, { brightAt }) => {
      if (!kept.get(repoId)?.has(brightAt)) skipped.add(start);
    });
    return skipped;
  });
}

function eachFlash(
  { visits, stays }: Plan,
  visit: (repoId: string, group: 0 | 1 | 2, start: number, flash: Flash) => void,
) {
  const brief = (at: number): Flash => ({ brightAt: at, fadesAt: at });
  for (const { repoId, burst, bombs } of visits) {
    const { brightAt, fadesAt } = LANDING;
    visit(repoId, 2, burst.from, { brightAt: burst.from + brightAt, fadesAt: burst.from + fadesAt });
    for (const { from } of bombs) visit(repoId, 0, from, brief(from + RING));
  }
  for (let i = 1; i < stays.length; i++) {
    const [from, to] = [stays[i - 1], stays[i]];
    if (!from || !to) continue;
    const { jumpsAt, entersAt } = jumpBetween(from, to);
    if (from.repoId !== null) visit(from.repoId, 1, jumpsAt, brief(jumpsAt));
    if (to.repoId !== null) visit(to.repoId, 1, entersAt, brief(entersAt));
  }
}

/**
 * Chooses which flashes to keep, and gives when each is bright. Those in an earlier
 * group are chosen first. There is never a second in which too many become bright,
 * or in which too many start to fade, which is what you see playing backwards.
 *
 * Flashes at exactly the same time count as one, because that is how they look.
 */
export function keepApart(groups: Flash[][]): Set<number> {
  const bright: number[] = [];
  const fading: number[] = [];
  for (const flashes of groups) {
    for (const { brightAt, fadesAt } of flashes.sort((a, b) => a.brightAt - b.brightAt)) {
      if (!hasRoom(bright, brightAt) || !hasRoom(fading, fadesAt)) continue;
      insert(bright, brightAt);
      insert(fading, fadesAt);
    }
  }
  return new Set(bright);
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
