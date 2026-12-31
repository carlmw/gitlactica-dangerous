import { describe, expect, test } from "vitest";
import { type DatasetId, datasets } from "../history/datasets";
import type { CommitEvent, History } from "../history/types";
import { DAY, HOUR, settings } from "../settings";
import { factsAt } from "./facts";
import { buildSchedule, dateAt, galaxyAt, screenTimeAt, waitingAt } from "./schedule";
import { shipAt } from "./ships";

// Durations are written out here, not read from settings, so that these check
// the spec's numbers. "About 3 seconds" for a trip is exactly 3.
const TRIP = 3;
const BURST = 2;
const BOMB = 3;
const LIMIT = 20;
const CLOSE = 1e-6;

const cases = (["small", "typical", "stress"] as const).flatMap((id) =>
  settings.playback.speeds.flatMap(({ id: speedId, perSecond: speed }) =>
    [true, false].map((skipsQuiet) => ({ id, speedId, speed, skipsQuiet })),
  ),
);
const histories = Object.fromEntries(
  (["small", "typical", "stress"] as const).map((id) => [id, datasets[id].create()]),
) as Record<DatasetId, History>;

const isLarge = ({ changes }: CommitEvent) =>
  changes.reduce((sum, { added, removed }) => sum + added + removed, 0) > 1000;

/**
 * One person can commit to so many repos at one moment that no pace could fit
 * them in 20 seconds. This gives those commits, with how long they have to take.
 */
function impossible({ events }: History) {
  const moments = Map.groupBy(events, ({ authorId, time }) => `${authorId} ${time}`);
  return new Map(
    [...moments.values()].flatMap((commits) => {
      const planets = new Set(commits.map(({ repoId }) => repoId)).size;
      const needed = planets * (TRIP + BURST) + commits.filter(isLarge).length * BOMB - BURST;
      return needed > LIMIT ? commits.map(({ id }) => [id, needed] as const) : [];
    }),
  );
}

test("only one moment in the datasets has too many commits to fit in 20 seconds", () => {
  const sizes = Object.values(histories).map((history) => impossible(history).size);
  expect(sizes).toEqual([0, 6, 0]);
});

describe.each(cases)("$id at $speedId per second, skipping: $skipsQuiet", ({ id, speed, skipsQuiet }) => {
  const history = histories[id];
  const schedule = buildSchedule(history, { speed, skipsQuiet });

  test("every commit is acted out once, in time, by its author's ship at the right planet", () => {
    const seen = new Map<string, number>();
    const exceptions = impossible(history);
    const problems: string[] = [];
    let late = 0;
    for (const ship of schedule.ships) {
      for (const { repoId, actions } of ship.visits) {
        for (const { commit, actsAt } of actions) {
          seen.set(commit.id, (seen.get(commit.id) ?? 0) + 1);
          const delay = actsAt - screenTimeAt(schedule, commit.time);
          if (delay > LIMIT + CLOSE) late++;
          const drawn = shipAt(ship, actsAt + CLOSE);
          if (
            commit.authorId !== ship.person.id ||
            commit.repoId !== repoId ||
            drawn?.phase !== "orbit" ||
            drawn.repoId !== repoId ||
            !drawn.visit?.actions.some((action) => action.commit === commit) ||
            delay < -CLOSE ||
            delay > (exceptions.get(commit.id) ?? LIMIT) + CLOSE ||
            dateAt(schedule, actsAt + CLOSE) < commit.time
          ) {
            problems.push(`${commit.id} after ${delay}`);
          }
        }
      }
    }
    expect(problems).toEqual([]);
    // The fifth and sixth of the six repos that the bot commits to at one moment.
    expect(late).toBe(id === "typical" ? 2 : 0);
    expect([...seen.values()].every((count) => count === 1)).toBe(true);
    expect([...seen.keys()].sort()).toEqual(history.events.map((event) => event.id).sort());
    expect(schedule.actions.map(({ commit }) => commit)).toEqual(history.events);
  });

  test("every trip and visit gets its full time, and playback waits for them all", () => {
    const problems: string[] = [];
    for (const { person, visits, leavesAt } of schedule.ships) {
      let previousEnd = 0;
      let previousRepo: string | null = null;
      for (const { repoId, departs, leftAt, burst, bombs, actions, to } of visits) {
        const large = actions.filter(({ commit }) => isLarge(commit));
        const lengths = [burst, ...bombs].map((effect) => effect.to - effect.from);
        const isFull =
          Math.abs(burst.to - burst.from - BURST) < CLOSE &&
          lengths.slice(1).every((length) => Math.abs(length - BOMB) < CLOSE) &&
          bombs.map(({ commit }) => commit).join() === large.map(({ commit }) => commit).join() &&
          Math.abs(to - burst.from - BURST - BOMB * large.length) < CLOSE;
        const starts = departs ?? burst.from;
        const travels = previousRepo !== repoId || leftAt !== null;
        const isTripRight = departs === null ? !travels : travels && Math.abs(burst.from - departs - TRIP) < CLOSE;
        const isFree = starts >= previousEnd - CLOSE;
        const hasLeft = leftAt === null || (leftAt >= previousEnd - CLOSE && starts >= leftAt + TRIP);
        if (!isFull || !isTripRight || !isFree || !hasLeft) problems.push(`${person.id} at ${starts}`);
        previousEnd = to;
        previousRepo = repoId;
      }
      if (leavesAt !== null) {
        if (leavesAt < previousEnd - CLOSE) problems.push(`${person.id} leaves early`);
        previousEnd = leavesAt + TRIP;
      }
      if (previousEnd > schedule.duration + CLOSE) problems.push(`${person.id} is cut short`);
    }
    expect(problems).toEqual([]);
    expect(waitingAt(schedule, schedule.duration)).toEqual(new Set());
  });

  test("the date slows only when a ship would otherwise fall too far behind", () => {
    const actionsByDate = Map.groupBy(schedule.actions, ({ commit }) => commit.time);
    const exceptions = impossible(history);
    for (const { fromDate, toDate, fromTime, toTime, isSkipped } of schedule.timeMap.segments) {
      const gap = toDate - fromDate;
      const seconds = toTime - fromTime;
      if (gap === 0) {
        expect([toDate, toTime]).toEqual([history.end, schedule.duration]);
        continue;
      }
      expect(isSkipped && (!skipsQuiet || gap <= 2 * HOUR)).toBe(false);
      if (seconds <= (isSkipped ? 3 : gap / speed) + CLOSE) continue;
      // It ends with a commit that only just makes it, or can't.
      const atLimit = (actionsByDate.get(toDate) ?? []).filter(
        ({ commit, landsAt, actsAt }) => exceptions.has(commit.id) || actsAt - landsAt > LIMIT - CLOSE,
      );
      // Or one that waited so that its bomb wouldn't hold up older commits.
      const bombs = (actionsByDate.get(toDate) ?? []).filter(({ isBomb }) => isBomb);
      expect(atLimit.length + bombs.length).toBeGreaterThan(0);
    }
  });

  test("ships leave after 14 days without a commit", () => {
    for (const { person, visits, leavesAt } of schedule.ships) {
      const own = history.events.filter(({ authorId }) => authorId === person.id);
      if (own.length === 0) continue;
      const last = own.at(-1)!;
      expect(leavesAt !== null).toBe(last.time + 14 * DAY <= history.end);
      for (const { leftAt, actions } of visits) {
        const index = own.indexOf(actions[0]!.commit);
        const before = own[index - 1];
        if (leftAt === null) continue;
        expect(actions[0]!.commit.time - before!.time).toBeGreaterThan(14 * DAY);
        expect(dateAt(schedule, leftAt + CLOSE)).toBeGreaterThanOrEqual(before!.time + 14 * DAY);
      }
    }
  });

  test("the commits still waiting are the ones that have landed but not been acted out", () => {
    for (let i = 0; i <= 40; i++) {
      const time = ((i * 0.618) % 1) * schedule.duration;
      const landed = factsAt(history, dateAt(schedule, time)).pastCommits.length;
      const expected = schedule.actions.slice(0, landed).filter(({ actsAt }) => actsAt > time);
      expect(waitingAt(schedule, time)).toEqual(new Set(expected.map(({ commit }) => commit.id)));
    }
  });
});

describe("the small dataset", () => {
  const small = histories.small;
  const schedule = buildSchedule(small, { speed: 6 * HOUR, skipsQuiet: true });
  const { ships, actions } = schedule;
  const visitsOf = (id: string) => ships.find(({ person }) => person.id === id)!.visits;
  const at = (message: string, repoId?: string) =>
    actions.find(({ commit }) => commit.message === message && (!repoId || commit.repoId === repoId))!;
  const visitWith = (message: string, repoId?: string) => {
    const { commit } = at(message, repoId);
    return visitsOf(commit.authorId).find((visit) => visit.actions.some((action) => action.commit === commit))!;
  };

  test("a person with no GitHub account has a ship that works like any other", () => {
    const { person, visits } = ships.find(({ person }) => person.login === null)!;
    expect(person.name).toBe("Tom Okafor");
    expect(visits.flatMap(({ actions }) => actions)).toHaveLength(7);
  });

  test("the bot has a ship, marked as a bot", () => {
    const bot = galaxyAt(schedule, visitsOf("bot")[0]!.burst.from).ships.find(({ person }) => person.kind === "bot");
    expect(bot).toMatchObject({ phase: "orbit", repoId: "api", person: { id: "bot" } });
  });

  test("a commit that only removes code, and one with no changes, get a normal burst", () => {
    for (const message of ["Remove the old forecast client", "Run the checks again"]) {
      const visit = visitWith(message);
      expect(visit.bombs).toEqual([]);
      expect(at(message).actsAt).toBe(visit.burst.from);
    }
  });

  test("a commit over 1,000 lines gets a change bomb after the burst", () => {
    const { commit, actsAt } = at("Generate the API client");
    const visit = visitWith("Generate the API client");
    expect(visit.bombs).toEqual([{ from: visit.burst.to, to: visit.to, commit }]);
    expect(actsAt).toBe(visit.burst.to);
  });

  test("commits that pass 1,000 lines only together share a burst, with no bomb", () => {
    const messages = [
      "Add the booking form", "Add the booking calendar", "Add the booking summary", "Test the booking pages",
    ];
    // At this speed Priya's ship is still busy when they land, so they wait together.
    const fast = buildSchedule(small, { speed: 7 * DAY, skipsQuiet: true });
    const together = fast.ships
      .flatMap(({ visits }) => visits)
      .find(({ actions }) => actions.some(({ commit }) => commit.message === messages[0]))!;
    expect(together.actions.map(({ commit }) => commit.message)).toEqual(expect.arrayContaining(messages));
    expect(together.bombs).toEqual([]);

    // At this one it is waiting in orbit, so it starts on the first at once.
    const visits = visitsOf("priya").filter(({ actions }) =>
      actions.some(({ commit }) => messages.includes(commit.message)),
    );
    expect(visits.map(({ actions, bombs }) => [actions.length, bombs.length])).toEqual([[1, 0], [3, 0]]);
  });

  test("the first ship reaches a new repo only once it exists", () => {
    const { departs } = visitWith("Initial commit");
    expect(galaxyAt(schedule, departs! + 1e-6).planets.map(({ repo }) => repo.id)).toContain("web");
  });

  test("no ship visits the repo with no commits", () => {
    expect(ships.flatMap(({ visits }) => visits).some(({ repoId }) => repoId === "notes")).toBe(false);
  });

  test("two people who commit to one repo at one moment work side by side", () => {
    const [ada, priya] = [at("Return times in UTC"), at("Log slow requests")];
    expect(ada.landsAt).toBe(priya.landsAt);
    const { ships: drawn } = galaxyAt(schedule, Math.max(ada.actsAt, priya.actsAt));
    const [a, b] = ["ada", "priya"].map((id) => drawn.find(({ person }) => person.id === id)!);
    expect([a!.repoId, b!.repoId]).toEqual(["api", "api"]);
    expect(Math.hypot(...a!.position.map((value, axis) => value - b!.position[axis]!))).toBeGreaterThan(0.2);
  });

  test("one person who commits to two repos at once, or seconds apart, visits them in turn", () => {
    for (const [first, second] of [
      [visitWith("Allow requests from the web app"), visitWith("Call the real API")],
      [visitWith("Rename quay to berth", "api"), visitWith("Rename quay to berth", "web")],
    ] as const) {
      expect([first.repoId, second.repoId]).toEqual(["api", "web"]);
      expect(second.departs).toBeCloseTo(first.to);
    }
  });
});
