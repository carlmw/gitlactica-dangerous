import { describe, expect, test } from "vitest";
import { type DatasetId, datasets } from "../history/datasets";
import type { CommitEvent, History } from "../history/types";
import { DAY, HOUR } from "../settings";
import { drawnSizeAt, growthOf } from "./drawnSize";
import { drawnRadius } from "./radius";
import { buildSchedule, galaxyAt, waitingAt } from "./schedule";
import type { Action } from "./visits";

const small = datasets.small.create();
const api = { ...small.repos[0]!, linesAtStart: 100 };

/** Commits to one repo of 100 lines, listed in the order that they land. */
function sizesFor(...commits: { added?: number; removed?: number; landsAt: number; actsAt: number; isBomb?: boolean }[]) {
  const actions = commits.map(({ added = 0, removed = 0, landsAt, actsAt, isBomb = false }): Action => {
    const commit: CommitEvent = { ...small.events[0]!, repoId: "api", changes: [{ language: "Go", added, removed }] };
    return { commit, landsAt, actsAt, isBomb };
  });
  const growth = growthOf([api], actions).get("api")!;
  return (time: number) => drawnSizeAt(growth, time);
}

test("a planet changes size while the burst plays, not when the commit lands", () => {
  const size = sizesFor({ added: 900, landsAt: 1, actsAt: 5 });
  expect([0, 1, 4.9, 5].map(size)).toEqual([100, 100, 100, 100]);
  expect(size(6)).toBeGreaterThan(200);
  expect(size(6)).toBeLessThan(900);
  expect([7, 50].map(size)).toEqual([1000, 1000]);
});

test("a change bomb takes its full three seconds", () => {
  const size = sizesFor({ removed: 60, landsAt: 1, actsAt: 5, isBomb: true });
  expect(size(7.5)).toBeGreaterThan(40);
  expect(size(8)).toBe(40);
});

test("commits acted out in another order end at the true size", () => {
  // The first empties the repo, so the true size ends at 0 + 300.
  const size = sizesFor({ removed: 500, landsAt: 1, actsAt: 10 }, { added: 300, landsAt: 2, actsAt: 3 });
  expect(size(9)).toBe(400);
  const during = [10, 10.5, 11, 11.5, 12].map(size);
  expect(during).toEqual(during.toSorted((a, b) => b - a));
  expect(size(12)).toBe(300);
});

test("a repo that nobody commits to keeps its size", () => {
  expect(sizesFor()(100)).toBe(100);
});

describe.each(
  (["small", "typical", "stress"] as const).flatMap((id) => [HOUR, 6 * HOUR, 7 * DAY].map((speed) => ({ id, speed }))),
)("$id at $speed", ({ id, speed }) => {
  const history: History = datasets[id satisfies DatasetId].create();
  const schedule = buildSchedule(history, { speed, skipsQuiet: true });
  /** When each action starts and ends, for a spread of them. */
  const every = Math.ceil(schedule.actions.length / 500);
  const edges = schedule.actions
    .filter((_, i) => i % every === 0)
    .flatMap(({ actsAt, landsAt, isBomb }) => [landsAt, actsAt, actsAt + (isBomb ? 3 : 2)]);

  test("planets never change size suddenly", () => {
    let most = 0;
    for (const time of edges) {
      const after = new Map(galaxyAt(schedule, time + 1e-5).planets.map(({ repo, radius }) => [repo.id, radius]));
      for (const { repo, radius } of galaxyAt(schedule, time - 1e-5).planets) {
        most = Math.max(most, Math.abs(after.get(repo.id)! - radius));
      }
    }
    expect(most).toBeLessThan(1e-3);
  });

  test("planets match their true size whenever nothing is waiting or playing", () => {
    let checked = 0;
    for (const time of [...edges, schedule.duration]) {
      const { planets, ships } = galaxyAt(schedule, time + 1e-5);
      const busy = new Set(ships.flatMap(({ visit }) => visit?.repoId ?? []));
      const waiting = waitingAt(schedule, time + 1e-5);
      for (const { commit } of schedule.actions) if (waiting.has(commit.id)) busy.add(commit.repoId);
      for (const { repo, radius, trueSize } of planets) {
        if (busy.has(repo.id)) continue;
        checked++;
        if (radius !== drawnRadius(trueSize)) expect.fail(`${repo.id} at ${time}`);
      }
    }
    expect(checked).toBeGreaterThan(history.repos.length);
  });
});
