import { describe, expect, test } from "vitest";
import { type DatasetId, datasets } from "../history/datasets";
import type { History } from "../history/types";
import { DAY, HOUR, settings } from "../settings";
import { factsAt } from "./facts";
import { drawnRadius } from "./radius";
import { buildSchedule, dateAt, galaxyAt, screenTimeAt } from "./schedule";

const small = datasets.small.create();
const web = small.repos.find((repo) => repo.id === "web")!;
const schedule = buildSchedule(small, { speed: 6 * HOUR });

test("the date moves at the chosen speed and stops at either end", () => {
  expect(schedule.duration).toBe(56);
  expect(dateAt(schedule, 0)).toBe(small.start);
  expect(dateAt(schedule, 4)).toBe(small.start + DAY);
  expect(dateAt(schedule, 56)).toBe(small.end);
  expect(dateAt(schedule, 1000)).toBe(small.end);
  expect(dateAt(schedule, -1)).toBe(small.start);
});

test("going to a commit's date includes that commit, at any speed", () => {
  for (const speed of [HOUR, 6 * HOUR, DAY, 7 * DAY, 12_345_678]) {
    const other = buildSchedule(small, { speed });
    for (const { time } of small.events) {
      expect(dateAt(other, screenTimeAt(other, time))).toBe(time);
    }
  }
});

test("a repo created during the timeline appears at its creation date", () => {
  const idsAt = (date: number) =>
    galaxyAt(schedule, screenTimeAt(schedule, date)).planets.map((planet) => planet.repo.id);
  expect(idsAt(web.createdAt - 1)).toEqual(["api", "notes"]);
  expect(idsAt(web.createdAt)).toEqual(["api", "web", "notes"]);
});

test("planets have their true size and the radius to match, and stay in place", () => {
  const positions = new Map(galaxyAt(schedule, schedule.duration).planets.map((p) => [p.repo.id, p.position]));
  for (const { time } of small.events) {
    const { trueSizes } = factsAt(small, time);
    for (const planet of galaxyAt(schedule, screenTimeAt(schedule, time)).planets) {
      expect(planet.trueSize).toBe(trueSizes.get(planet.repo.id));
      expect(planet.radius).toBe(drawnRadius(planet.trueSize));
      expect(planet.position).toEqual(positions.get(planet.repo.id));
    }
  }
});

test("a history with no repos gives an empty galaxy", () => {
  const empty: History = { ...small, repos: [], events: [] };
  expect(galaxyAt(buildSchedule(empty, { speed: DAY }), 1).planets).toEqual([]);
});

describe("speed on the stress dataset", () => {
  const stress = datasets.stress.create();

  test("any date is ready in well under 100 ms, including the first", () => {
    const start = performance.now();
    factsAt(stress, stress.end);
    const first = performance.now() - start;
    expect(first).toBeLessThan(100);

    const jumps = 500;
    const restart = performance.now();
    for (let i = 0; i < jumps; i++) {
      // Hops back and forth across the whole year.
      factsAt(stress, stress.start + ((i * 0.618) % 1) * 365 * DAY);
    }
    const each = (performance.now() - restart) / jumps;
    console.info(`factsAt on stress: first ${first.toFixed(1)} ms, then ${each.toFixed(3)} ms each`);
    expect(each).toBeLessThan(5);
  });
});

test.each<DatasetId>(["small", "typical", "stress"])("the %s dataset plays right through", (id) => {
  const history = datasets[id].create();
  const whole = buildSchedule(history, settings.playback);
  expect(galaxyAt(whole, 0).planets.length).toBeLessThan(history.repos.length);
  expect(galaxyAt(whole, whole.duration).planets).toHaveLength(history.repos.length);
});
