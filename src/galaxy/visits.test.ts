import { describe, expect, test } from "vitest";
import type { CommitEvent, History } from "../history/types";
import { DAY, HOUR, SECOND } from "../settings";
import { buildSchedule, dateAt, screenTimeAt } from "./schedule";
import type { Visit } from "./visits";

const start = Date.UTC(2026, 0, 1);

type Row = [hour: number, author: string, repo: string, lines?: number];

/** Played at 1 hour per second with nothing skipped, so hours are also seconds. */
function plan(rows: Row[], endHour = 100) {
  const names = (column: 1 | 2) => [...new Set(rows.map((row) => row[column]))];
  const history: History = {
    start,
    end: start + endHour * HOUR,
    viewerId: null,
    repos: names(2).map((id) => ({ id, name: id, createdAt: start - DAY, language: null, linesAtStart: 0 })),
    people: names(1).map((id) => ({ id, name: id, login: null, kind: "human" })),
    events: rows.map(([hour, authorId, repoId, lines = 1], index): CommitEvent => ({
      type: "commit",
      id: `c${index}`,
      time: start + Math.round(hour * HOUR),
      repoId,
      authorId,
      message: "",
      changes: [{ language: null, added: lines, removed: 0 }],
    })),
  };
  return buildSchedule(history, { speed: HOUR, skipsQuiet: false });
}

type Planned = ReturnType<typeof plan>;

const visitsOf = (schedule: Planned, author: string) =>
  schedule.ships.find(({ person }) => person.id === author)?.visits ?? [];
const summary = (visits: Visit[]) =>
  visits.map(({ repoId, actions }) => [repoId, ...actions.map(({ commit }) => commit.id)].join(" "));
const actsAt = (schedule: Planned, id: string) =>
  schedule.actions.find(({ commit }) => commit.id === id)!.actsAt;

test("a ship sets off when a commit lands, and acts it out on arrival", () => {
  const [visit] = visitsOf(plan([[10, "ada", "api"]]), "ada");
  expect(visit).toMatchObject({ repoId: "api", departs: 10, burst: { from: 13, to: 15 }, to: 15 });
});

test("commits that land before the burst starts share the visit", () => {
  const schedule = plan([[10, "ada", "api"], [12.9, "ada", "api"], [13.1, "ada", "api"]]);
  expect(summary(visitsOf(schedule, "ada"))).toEqual(["api c0 c1", "api c2"]);
});

test("a commit that lands exactly as the burst starts gets the next visit", () => {
  const schedule = plan([[10, "ada", "api"], [13, "ada", "api"]]);
  expect(summary(visitsOf(schedule, "ada"))).toEqual(["api c0", "api c1"]);
});

test("the next visit to the same planet needs no trip", () => {
  const [, second, third] = visitsOf(
    plan([[10, "ada", "api"], [14, "ada", "api"], [30, "ada", "api"]]),
    "ada",
  );
  expect(second).toMatchObject({ departs: null, burst: { from: 15, to: 17 } });
  expect(third).toMatchObject({ departs: null, burst: { from: 30, to: 32 } });
});

test("a commit joins the visit already waiting for its planet, ahead of others", () => {
  const schedule = plan([
    [10, "ada", "api"], [11, "ada", "web"], [12, "ada", "docs"], [14, "ada", "web"], [14.5, "ada", "api"],
  ]);
  const visits = visitsOf(schedule, "ada");
  expect(summary(visits)).toEqual(["api c0", "web c1 c3", "docs c2", "api c4"]);
  expect(visits.map(({ departs }) => departs)).toEqual([10, 15, 20, 25]);
});

test("ships have their own queues", () => {
  const schedule = plan([[10, "ada", "api"], [10, "tom", "api"], [11, "tom", "web"]]);
  expect(summary(visitsOf(schedule, "ada"))).toEqual(["api c0"]);
  expect(summary(visitsOf(schedule, "tom"))).toEqual(["api c1", "web c2"]);
});

describe("change bombs", () => {
  test("follow the burst one at a time, and are acted out when they go off", () => {
    const schedule = plan([
      [10, "ada", "api", 1001], [11, "ada", "api", 5], [12, "ada", "api", 4000], [12, "ada", "web"],
    ]);
    const [api, web] = visitsOf(schedule, "ada");
    expect(api).toMatchObject({
      burst: { from: 13, to: 15 },
      bombs: [{ from: 15, to: 18 }, { from: 18, to: 21 }],
      to: 21,
    });
    expect(["c0", "c1", "c2"].map((id) => actsAt(schedule, id))).toEqual([15, 13, 18]);
    expect(web?.departs).toBe(21);
  });

  test("need one commit of more than 1,000 lines", () => {
    const [visit] = visitsOf(plan([[10, "ada", "api", 1000], [11, "ada", "api", 900]]), "ada");
    expect(visit).toMatchObject({ bombs: [], to: 15 });
  });
});

describe("the 20-second limit", () => {
  const minutes = 1 / 60;
  const delays = ({ actions }: Planned) => actions.map(({ actsAt, landsAt }) => actsAt - landsAt);

  test("the date slows just enough, and only when a ship would fall further behind", () => {
    // Trips and visits take 5 seconds, so the last of 4 bursts would be 18 behind.
    const four = plan(["a", "b", "c", "d"].map((repo, i) => [10 + i * minutes, "ada", repo]));
    expect(screenTimeAt(four, start + 10.05 * HOUR)).toBeCloseTo(10.05);

    const five = plan(["a", "b", "c", "d", "e"].map((repo, i) => [10 + i * minutes, "ada", repo]));
    const [, , , , last] = delays(five);
    expect(last).toBeCloseTo(20);
    expect(actsAt(five, "c4")).toBeCloseTo(33);
    expect(screenTimeAt(five, five.history.events[3]!.time)).toBeCloseTo(10.05);
    expect(five.duration).toBeCloseTo(100 + 13 - 10 - 4 * minutes);
  });

  test("a change bomb can't push commits already waiting past it", () => {
    const rows: Row[] = [[10, "ada", "z"], [10.1, "ada", "a"], [10.2, "ada", "b"]];
    const roomy = plan([...rows, [10.4, "ada", "a", 5000]]);
    expect(summary(visitsOf(roomy, "ada"))).toEqual(["z c0", "a c1 c3", "b c2"]);

    // Joining would make c3 20.7 seconds late, so the date waits for that visit to start.
    const full = plan([...rows, [10.3, "ada", "c"], [10.4, "ada", "a", 5000]]);
    expect(summary(visitsOf(full, "ada"))).toEqual(["z c0", "a c1", "b c2", "c c3", "a c4"]);
    expect(full.actions[4]!.landsAt).toBeCloseTo(18);
    expect(Math.max(...delays(full))).toBeLessThanOrEqual(20 + 1e-9);
  });

  test("covers change bombs, which come after the burst", () => {
    const schedule = plan(Array.from({ length: 12 }, (_, i): Row => [10 + i * minutes, "ada", "a", 2000]));
    expect(schedule.actions).toHaveLength(12);
    expect(Math.max(...delays(schedule))).toBeCloseTo(20);
  });

  test("commits at one moment that can't fit are still all acted out in full", () => {
    const repos = ["a", "b", "c", "d", "e", "f", "g"];
    const schedule = plan([[9, "ada", "z"], ...repos.map((repo): Row => [10, "ada", repo])]);
    const visits = visitsOf(schedule, "ada");
    expect(visits).toHaveLength(8);
    for (const { departs, burst } of visits) expect(burst.from - departs!).toBeCloseTo(3);
    expect(new Set(schedule.actions.slice(1).map(({ landsAt }) => landsAt)).size).toBe(1);
  });

  test("a moment like that doesn't make the next commit wait any longer than it has to", () => {
    const repos = ["a", "b", "c", "d", "e", "f", "g"];
    const schedule = plan([...repos.map((repo): Row => [10, "ada", repo]), [10.1, "ada", "h"]]);
    expect(delays(schedule).at(-1)).toBeCloseTo(20);
  });
});

test("at the end the date stops while ships finish", () => {
  const schedule = plan([[9.5, "ada", "api"], [9.8, "ada", "web"]], 10);
  expect(schedule.duration).toBeCloseTo(19.5);
  expect(dateAt(schedule, 10)).toBe(start + 10 * HOUR);
  expect(dateAt(schedule, 15)).toBe(start + 10 * HOUR);
  expect(screenTimeAt(schedule, start + 10 * HOUR)).toBe(10);
});

describe("idle ships", () => {
  const idle = 14 * 24;

  test("leave 14 days after their last commit, and come back from outside", () => {
    const schedule = plan([[10, "ada", "api"], [10 + idle + 50, "ada", "api"]], 1000);
    const [ship] = schedule.ships;
    const [, second] = ship!.visits;
    expect(second).toMatchObject({ leftAt: 10 + idle, departs: 60 + idle });
    expect(ship!.leavesAt).toBeCloseTo(60 + 2 * idle);
  });

  test("finish leaving, and are gone for a second, before they come back", () => {
    const schedule = plan([[10, "ada", "api"], [11 + idle, "ada", "api"]], 1000);
    expect(visitsOf(schedule, "ada")[1]).toMatchObject({ leftAt: 10 + idle, departs: 14 + idle });
  });

  test("stay if a commit lands in time, or the history ends first", () => {
    const schedule = plan([[10, "ada", "api"], [10 + idle, "ada", "api"]], 11 + idle);
    expect(visitsOf(schedule, "ada")[1]).toMatchObject({ leftAt: null, departs: null });
    expect(schedule.ships[0]!.leavesAt).toBeNull();
  });

  test("have time to leave before playback stops", () => {
    expect(plan([[10, "ada", "api"]], 10 + idle + 1).duration).toBeCloseTo(13 + idle);
  });
});

test("people with no commits have no visits", () => {
  const { history, settings } = plan([[10, "ada", "api"]]);
  const people = [...history.people, { id: "tom", name: "Tom", login: null, kind: "human" as const }];
  const schedule = buildSchedule({ ...history, people }, settings);
  expect(schedule.ships.map(({ visits }) => visits.length)).toEqual([1, 0]);
});

test("a commit a moment after the start is handled", () => {
  const schedule = plan([[0, "ada", "api"], [SECOND / HOUR, "ada", "api"]]);
  expect(summary(visitsOf(schedule, "ada"))).toEqual(["api c0 c1"]);
});
