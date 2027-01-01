import { Quaternion, Vector3 } from "three";
import { describe, expect, test } from "vitest";
import { buildSchedule, galaxyAt } from "../galaxy/schedule";
import type { Visit } from "../galaxy/visits";
import { datasets } from "../history/datasets";
import type { Change } from "../history/types";
import { HOUR, settings } from "../settings";
import { type BeamLine, createBeamLines } from "./beamLines";
import { createShipPoses } from "./shipPoses";

const small = datasets.small.create();
const schedule = buildSchedule(small, { speed: 6 * HOUR, skipsQuiet: true });
const pose = { position: new Vector3(4, 0, 0), quaternion: new Quaternion() };
const planet = new Vector3(0, 0, 0);

/** The lines for one ship at 4 units from a planet at the origin. */
function linesFor(changes: Change[], { time = 1, radius = 2, isBomb = false, mayFlash = true, isCalm = false } = {}) {
  const commit = { ...small.events[0]!, changes };
  const visit: Visit = {
    repoId: "api", departs: null, leftAt: null, burst: { from: 0, to: 2 }, to: isBomb ? 5 : 2,
    bombs: isBomb ? [{ from: 2, to: 5, commit }] : [],
    actions: [{ commit, landsAt: 0, actsAt: isBomb ? 2 : 0, isBomb }],
  };
  const ship = { ...galaxyAt(schedule, 30).ships[0]!, visit, mayFlash };
  const { lines, count } = createBeamLines(1)(
    [ship], new Map([[ship.person.id, pose]]), new Map([["api", radius]]), new Map([["api", [0, 0, 0]]]), time, isCalm,
  );
  return lines.slice(0, count);
}
const both: Change[] = [
  { language: "Go", added: 90, removed: 20 }, { language: "CSS", added: 9, removed: 40 },
];
const nearShip = (point: Vector3) => point.distanceTo(pose.position) < 0.5;
const onSurface = (point: Vector3, radius: number) => Math.abs(point.distanceTo(planet) - radius) < 1e-6;

test("added code runs from the ship to the planet's surface, and removed code the other way", () => {
  const lines = linesFor(both);
  expect(lines.filter(({ kind }) => kind === "strand").map(({ flow, language }) => [flow, language])).toEqual([
    ["added", "Go"], ["added", "CSS"], ["removed", "CSS"], ["removed", "Go"],
  ]);
  for (const { flow, source, target } of lines) {
    expect(nearShip(flow === "added" ? source : target)).toBe(true);
    expect(onSurface(flow === "added" ? target : source, 2)).toBe(true);
  }
});

test("beams end on the surface of the smallest and largest planets, even at their widest", () => {
  const wide = ["Go", "CSS", "HTML", "YAML"].map((language) => ({ language, added: 450, removed: 450 }));
  for (const radius of [settings.planet.minRadius, settings.planet.maxRadius]) {
    const lines = linesFor(wide.map((change) => ({ ...change, added: 1e6, removed: 1e6 })), { radius });
    expect(lines).toHaveLength(10);
    for (const { flow, source, target } of lines) {
      expect(onSurface(flow === "added" ? target : source, radius)).toBe(true);
    }
  }
});

test("beams side by side don't overlap", () => {
  const strands = linesFor(both).filter(({ kind }) => kind === "strand");
  const ends = strands.map(({ flow, source, target, width }) => ({ end: flow === "added" ? target : source, width }));
  ends.forEach((a, i) => {
    for (const b of ends.slice(i + 1)) {
      expect(a.end.distanceTo(b.end)).toBeGreaterThanOrEqual((a.width + b.width) / 2 - 1e-6);
    }
  });
});

test("nothing is drawn for a commit with no changes, or when no effect is playing", () => {
  expect(linesFor([])).toEqual([]);
  expect(linesFor(both, { time: 2 })).toEqual([]);
});

test("a bomb has one line each way that it moved code, larger than any beam", () => {
  const lines = linesFor([{ language: "Go", added: 5000, removed: 3 }], { time: 3.5, isBomb: true });
  expect(lines.map(({ kind, flow, language, progress }) => [kind, flow, language, progress])).toEqual([
    ["bomb", "added", "Go", 0.5], ["bomb", "removed", "Go", 0.5],
  ]);
  expect(lines[0]!.width).toBeGreaterThan(4 * settings.beams.maxWidth);
  const [huge] = linesFor([{ language: "Go", added: 5e6, removed: 0 }], { time: 3.5, isBomb: true });
  expect(huge!.width).toBe(lines[0]!.width);
});

describe("with real ships", () => {
  test("beams follow ships while they move to new places after a setting changes", () => {
    const other = buildSchedule(small, { speed: HOUR, skipsQuiet: true });
    const update = createShipPoses(schedule.positions);
    const beams = createBeamLines(small.people.length);
    const { commit, actsAt } = other.actions[5]!;
    update(galaxyAt(schedule, 20).ships, schedule, 0.016);
    const time = actsAt + 1;
    const { ships, planets } = galaxyAt(other, time);
    const radii = new Map(planets.map(({ repo, radius }) => [repo.id, radius]));
    for (const seconds of [0.016, settings.ships.blendSeconds / 5, 1]) {
      const poses = update(ships, other, seconds);
      const { lines, count } = beams(ships, poses, radii, other.positions, time);
      const { position } = poses.get(commit.authorId)!;
      const near = (line: BeamLine) => (line.flow === "added" ? line.source : line.target).distanceTo(position) < 0.5;
      expect(lines.slice(0, count).some(near)).toBe(true);
    }
  });

  test("lines are reused from frame to frame, and never run out", () => {
    const stress = datasets.stress.create();
    const busy = buildSchedule(stress, { speed: 6 * HOUR, skipsQuiet: true });
    const update = createShipPoses(busy.positions);
    const beams = createBeamLines(stress.people.length);
    const seen = new Set<BeamLine[]>();
    let most = 0;
    for (let i = 0; i < 300; i++) {
      const time = (i / 300) * busy.duration;
      const { ships, planets } = galaxyAt(busy, time);
      const radii = new Map(planets.map(({ repo, radius }) => [repo.id, radius]));
      const { lines, count } = beams(ships, update(ships, busy, 0.016), radii, busy.positions, time);
      seen.add(lines);
      most = Math.max(most, count);
      expect(lines.slice(0, count).every(({ source, target }) =>
        [...source.toArray(), ...target.toArray()].every(Number.isFinite))).toBe(true);
      expect(count).toBeLessThanOrEqual(lines.length);
    }
    expect(seen.size).toBe(1);
    expect(most).toBeGreaterThan(10);
  });
});

test("nothing may flash if its ship mustn't, or for people who ask for less motion", () => {
  const mayAll = (options: object) => linesFor(both, options).map(({ mayFlash }) => mayFlash);
  expect(new Set(mayAll({}))).toEqual(new Set([true]));
  expect(new Set(mayAll({ mayFlash: false }))).toEqual(new Set([false]));
  expect(new Set(mayAll({ isCalm: true }))).toEqual(new Set([false]));
  expect(new Set(mayAll({ isCalm: true, isBomb: true, time: 3 }))).toEqual(new Set([false]));
});
