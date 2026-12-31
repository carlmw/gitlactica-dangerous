import { describe, expect, test } from "vitest";
import { type DatasetId, datasets } from "../history/datasets";
import type { History } from "../history/types";
import { settings } from "../settings";
import { factsAt } from "./facts";
import { advance, atStart, changeSchedule, type Direction, play, seek, step } from "./playback";
import { buildSchedule, dateAt, type Galaxy, galaxyAt, type Schedule, screenTimeAt } from "./schedule";

const histories = Object.fromEntries(
  (["small", "typical", "stress"] as const).map((id) => [id, datasets[id].create()]),
) as Record<DatasetId, History>;

const cases = (["small", "typical", "stress"] as const).flatMap((id) =>
  settings.playback.speeds.flatMap(({ id: speedId, perSecond: speed }) =>
    [true, false].map((skipsQuiet) => ({ id, speedId, speed, skipsQuiet })),
  ),
);

/** Commit moments and the times just around them, spread over the history, plus both ends. */
function datesToCheck({ start, end, events }: History) {
  const dates = [start, end];
  for (let i = 0; i < 12; i++) {
    const { time } = events[Math.floor((i / 11) * (events.length - 1))]!;
    dates.push(time - 1, time, time + 1, Math.round(start + ((i + 0.37) / 12) * (end - start)));
  }
  return [...new Set(dates)]
    .filter((date) => date >= start && date <= end)
    .sort((a, b) => a - b);
}

/** The end is reached when playback stops there, and any other date when it first shows. */
const reaches = (schedule: Schedule, date: number) =>
  date === schedule.history.end ? schedule.duration : screenTimeAt(schedule, date);

/**
 * Plays through in uneven frames, and gives the screen time and the galaxy as it
 * reaches each date. It never uses `seek`, which is what this is compared with.
 */
function playThrough(schedule: Schedule, dates: number[], direction: Direction) {
  const galaxies = new Map<number, { screenTime: number; galaxy: Galaxy }>();
  const back = direction === "backwards";
  let playback = play(atStart, schedule, direction);
  let frame = 0;
  for (const date of back ? dates.toReversed() : dates) {
    const target = reaches(schedule, date);
    for (;;) {
      const left = Math.abs(target - playback.screenTime);
      if (left < 1e-9) break;
      // From 60 frames a second down to the longest a frame can be.
      const seconds = 1 / 60 + ((frame * 0.618) % 1) * (0.1 - 1 / 60);
      playback = advance(playback, schedule, Math.min(seconds, left));
      if (frame++ % 500 === 0) galaxyAt(schedule, playback.screenTime);
    }
    galaxies.set(date, { screenTime: playback.screenTime, galaxy: galaxyAt(schedule, playback.screenTime) });
  }
  expect(playback).toMatchObject({ isPlaying: false, screenTime: back ? 0 : schedule.duration });
  return galaxies;
}

/** The sizes worked out the long way, to check against. */
function sizesByHand({ repos, events }: History, date: number) {
  const sizes = new Map(repos.map(({ id, linesAtStart }) => [id, linesAtStart]));
  for (const { time, repoId, changes } of events) {
    if (time > date) break;
    const change = changes.reduce((sum, { added, removed }) => sum + added - removed, 0);
    sizes.set(repoId, Math.max(sizes.get(repoId)! + change, 0));
  }
  return repos.filter(({ createdAt }) => createdAt <= date).map(({ id }) => [id, sizes.get(id)]);
}

describe.each(cases)("$id at $speedId per second, skipping: $skipsQuiet", ({ id, speed, skipsQuiet }) => {
  const history = histories[id];
  const dates = datesToCheck(history);
  const schedule = buildSchedule(history, { speed, skipsQuiet });
  const fresh = buildSchedule(history, { speed, skipsQuiet });

  test("playing forwards, backwards or jumping gives the same galaxy", () => {
    const forwards = playThrough(schedule, dates, "forwards");
    const backwards = playThrough(schedule, dates, "backwards");
    for (const date of dates) {
      const jumped = galaxyAt(schedule, seek(atStart, schedule, date).screenTime);
      expect(jumped.date).toBe(date);
      expect(jumped.planets.map(({ repo, trueSize }) => [repo.id, trueSize])).toEqual(
        sizesByHand(history, date),
      );
      for (const { screenTime, galaxy } of [forwards.get(date)!, backwards.get(date)!]) {
        // Adding up frames is out by less than a millionth of a second, and at the
        // very same screen time a schedule built afresh gives the very same galaxy.
        expect(Math.abs(screenTime - reaches(schedule, date))).toBeLessThan(1e-6);
        expect(galaxy).toEqual(galaxyAt(fresh, screenTime));
        expect(galaxy.planets.map((planet) => ({ ...planet, radius: 0 }))).toEqual(
          jumped.planets.map((planet) => ({ ...planet, radius: 0 })),
        );
        galaxy.planets.forEach(({ radius }, i) => {
          expect(Math.abs(radius - jumped.planets[i]!.radius)).toBeLessThan(0.001);
        });
        const doing = ({ ships }: Galaxy) =>
          ships.map(({ person, phase, repoId, visit }) => [person.id, phase, repoId, visit?.actions[0]?.commit.id]);
        expect(doing(galaxy)).toEqual(doing(jumped));
        galaxy.ships.forEach((ship, i) => {
          for (const part of ["position", "direction", "up"] as const) {
            const other = jumped.ships[i]![part];
            expect(Math.hypot(...ship[part].map((value, axis) => value - other[axis]!))).toBeLessThan(0.001);
          }
        });
      }
    }
  });

  test("the date only ever moves with screen time, and covers the whole history", () => {
    const steps = 5000;
    let previous = history.start;
    for (let i = 0; i <= steps; i++) {
      const date = dateAt(schedule, (i / steps) * schedule.duration);
      expect(date).toBeGreaterThanOrEqual(previous);
      previous = date;
    }
    expect(dateAt(schedule, 0)).toBe(history.start);
    expect(previous).toBe(history.end);
  });

  test("stepping reaches every commit moment, in both directions", () => {
    const moments = [...new Set(history.events.map(({ time }) => time))];
    let playback = atStart;
    const visit = (direction: Direction) => {
      const visited: number[] = [];
      for (;;) {
        const next = step(playback, schedule, direction);
        if (next === playback) return visited;
        playback = next;
        visited.push(dateAt(schedule, playback.screenTime));
      }
    };
    expect(visit("forwards")).toEqual(moments);
    expect(visit("backwards")).toEqual(moments.toReversed().slice(1));
  });

  test("changing to any other speed or skipping keeps the date and the facts", () => {
    const others = cases.filter((other) => other.id === id);
    for (let i = 0; i <= 20; i++) {
      // The last few are while ships finish, if there is such a time.
      const stops = screenTimeAt(schedule, history.end);
      const [from, to] = i > 16 ? [stops, schedule.duration] : [0, schedule.duration];
      const before = { ...atStart, screenTime: from + ((i * 0.618) % 1) * (to - from) };
      const date = dateAt(schedule, before.screenTime);
      const facts = factsAt(history, date);
      const other = buildSchedule(history, others[i % others.length]!);
      const after = changeSchedule(before, schedule, other);
      const galaxy = galaxyAt(other, after.screenTime);
      expect(galaxy.date).toBe(date);
      expect(new Map(galaxy.planets.map((planet) => [planet.repo.id, planet.trueSize]))).toEqual(
        facts.trueSizes,
      );
      expect(factsAt(history, galaxy.date)).toEqual(facts);
    }
  });
});
