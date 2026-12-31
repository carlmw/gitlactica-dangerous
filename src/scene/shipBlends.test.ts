import { Quaternion, Vector3 } from "three";
import { describe, expect, test } from "vitest";
import { advance, atStart, changeSchedule, play, type Playback } from "../galaxy/playback";
import { buildSchedule, galaxyAt, type Schedule } from "../galaxy/schedule";
import { type DatasetId, datasets } from "../history/datasets";
import { settings } from "../settings";
import { createPlanetRadii } from "./planetRadii";
import { createShipPoses, type ShipPose } from "./shipPoses";

// Real ships moving to new places after a setting changes, drawn as the scene does.

const RATE = 120;
const { blendSeconds } = settings.ships;
/** Room for half a ship. */
const ROOM = 0.35;
/**
 * The most of its way that a ship may go in one frame. A steady blend's fastest is
 * 0.025, and a ship that is also in a jump reaches about 0.16. Straight through a
 * planet's middle and round it would be over 0.6.
 */
const FURTHEST = 0.2;
/** The most it may turn in a frame beyond its own turning, in radians. A steady blend's most is 0.08. */
const SHARPEST = 0.1;

type Track = {
  pose: ShipPose; facing: Quaternion; length: number; furthest: number; sharpest: number; closest: number;
  /** Whether it was on screen from start to finish. */
  isWhole: boolean;
};

/** Follows every ship on screen through one or two changes, and says how each one's way went. */
function followShips([first, ...changes]: Schedule[], opening: Playback) {
  let current = first!;
  let playback = opening;
  const update = createShipPoses(current.positions);
  const plain = createShipPoses(current.positions);
  const radii = createPlanetRadii();
  let tracks = new Map<string, Track>();
  const finished: Track[] = [];

  function draw(seconds: number, isFirst = false) {
    const { ships, planets } = galaxyAt(current, playback.screenTime);
    radii.update(planets, current, seconds);
    const poses = update(ships, current, seconds);
    // The same schedule throughout, so these are where ships are heading for.
    const aims = plain(ships, plain, seconds);
    const next = new Map<string, Track>();
    for (const [id, pose] of poses) {
      const facing = aims.get(id)!.quaternion;
      const track = tracks.get(id) ?? {
        pose, facing, length: 0, furthest: 0, sharpest: 0, closest: Infinity, isWhole: isFirst,
      };
      const step = pose.position.distanceTo(track.pose.position);
      const turn = pose.quaternion.angleTo(track.pose.quaternion) - facing.angleTo(track.facing);
      for (const { repo, position } of planets) {
        const gap = pose.position.distanceTo(new Vector3(...position)) - radii.get(repo.id)!;
        track.closest = Math.min(track.closest, gap);
      }
      next.set(id, {
        ...track, pose, facing,
        length: track.length + step,
        furthest: Math.max(track.furthest, step),
        sharpest: Math.max(track.sharpest, turn),
      });
    }
    for (const [id, track] of tracks) if (!next.has(id)) finished.push({ ...track, isWhole: false });
    tracks = next;
  }

  draw(0, true);
  changes.forEach((next, index) => {
    playback = changeSchedule(playback, current, next);
    current = next;
    draw(0);
    // A second change comes part of the way through the first.
    const seconds = index < changes.length - 1 ? blendSeconds * 0.4 : blendSeconds + 0.05;
    for (let frame = 0; frame < seconds * RATE; frame++) {
      playback = advance(playback, current, 1 / RATE);
      draw(1 / RATE);
    }
  });
  return [...finished, ...tracks.values()];
}

/** Every setting changed to every other, at this many moments each. */
function* changesIn(id: DatasetId, moments: number, isTwice: boolean) {
  const history = datasets[id].create();
  const schedules = settings.playback.speeds.flatMap(({ perSecond: speed }) =>
    [true, false].map((skipsQuiet) => buildSchedule(history, { speed, skipsQuiet })),
  );
  let count = 0;
  for (const [i, from] of schedules.entries()) {
    for (const [j, to] of schedules.entries()) {
      if (i === j) continue;
      for (let moment = 0; moment < moments; moment++) {
        count++;
        const paused = { ...atStart, screenTime: ((count * 0.618034) % 1) * from.duration };
        const playback = [paused, play(paused, from), play(paused, from, "backwards")][count % 3]!;
        const third = schedules[(j + 1 + (count % 7)) % schedules.length]!;
        yield { schedules: isTwice ? [from, to, third] : [from, to], playback };
      }
    }
  }
}

describe.each([
  ["small", 12], ["typical", 12], ["stress", 1],
] as const)("in %s, after any change of speed or skipping", (id, moments) => {
  test.each([
    ["ships", false],
    ["ships whose first change was interrupted by a second", true],
  ])("%s keep clear of planets, and move smoothly", (_name, isTwice) => {
    const tracks = [...changesIn(id, moments, isTwice)].flatMap(({ schedules, playback }) =>
      followShips(schedules, playback),
    );
    expect(tracks.length).toBeGreaterThan(1000);
    const share = (isWrong: (track: Track) => boolean) => tracks.filter(isWrong).length / tracks.length;
    expect({
      through: share(({ closest }) => closest < 0),
      tooClose: share(({ closest }) => closest < ROOM),
      // Ships that hardly move, or come and go on the way, have no distance worth sharing out.
      leaps: share(({ furthest, length, isWhole }) => isWhole && furthest > FURTHEST * Math.max(length, 3)),
      spins: share(({ sharpest }) => sharpest > SHARPEST),
    }).toEqual({ through: 0, tooClose: 0, leaps: 0, spins: 0 });
  }, 20_000);
});
