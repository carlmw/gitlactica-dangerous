import { expect, test } from "vitest";
import { buildSchedule, type Schedule } from "../galaxy/schedule";
import { shipAt } from "../galaxy/ships";
import type { CommitEvent, History } from "../history/types";
import { createSmall } from "../history/small";
import { DAY, HOUR, settings } from "../settings";
import { whereaboutsOf } from "./whereabouts";

const { leaveSeconds, jumpSeconds, enterSeconds } = settings.ships;
const small = createSmall();
const schedule = buildSchedule(small, { speed: 6 * HOUR, skipsQuiet: true });

function where(from: Schedule, personId: string, screenTime: number) {
  const plan = from.ships.find(({ person }) => person.id === personId)!;
  return whereaboutsOf(from, personId, shipAt(plan, screenTime), screenTime);
}

function visitsOf(from: Schedule, personId: string) {
  return from.ships.find(({ person }) => person.id === personId)!.visits;
}

test("a ship that hasn't arrived is outside the galaxy", () => {
  expect(where(schedule, "ada", 0)).toBe("Outside the galaxy");
});

test("somebody who isn't in the data is outside the galaxy", () => {
  expect(whereaboutsOf(schedule, "nobody", null, 0)).toBe("Outside the galaxy");
});

test("each part of a ship's first trip and visit is described", () => {
  const [first] = visitsOf(schedule, "ada");
  const departs = first!.departs!;
  expect(where(schedule, "ada", departs + leaveSeconds / 2)).toBe(
    "Travelling to harbour/api from outside the galaxy",
  );
  expect(where(schedule, "ada", departs + leaveSeconds + jumpSeconds / 2)).toBe(
    "Travelling to harbour/api from outside the galaxy",
  );
  expect(where(schedule, "ada", departs + leaveSeconds + jumpSeconds + enterSeconds / 2)).toBe(
    "Arriving at harbour/api",
  );
  const count = first!.actions.length;
  expect(where(schedule, "ada", first!.burst.from + 0.1)).toBe(
    `At harbour/api, acting out ${count} commit${count === 1 ? "" : "s"}`,
  );
});

test("a trip between planets names both", () => {
  const visit = visitsOf(schedule, "ada").find(({ repoId }) => repoId === "web")!;
  const middle = visit.departs! + leaveSeconds + jumpSeconds / 2;
  expect(where(schedule, "ada", middle)).toBe("Travelling to harbour/web from harbour/api");
});

test("an idle ship is in orbit, then leaves the galaxy", () => {
  const commit: CommitEvent = { ...small.events[0]!, id: "only" };
  const history: History = { ...small, end: small.start + 60 * DAY, events: [commit] };
  const quiet = buildSchedule(history, { speed: DAY, skipsQuiet: false });
  const ship = quiet.ships.find(({ person }) => person.id === commit.authorId)!;
  const [visit] = ship.visits;
  const leaves = ship.leavesAt!;
  expect(where(quiet, commit.authorId, visit!.to + 0.1)).toBe("In orbit at harbour/api");
  expect(where(quiet, commit.authorId, leaves + leaveSeconds + 0.1)).toBe(
    "Leaving the galaxy from harbour/api",
  );
  expect(where(quiet, commit.authorId, quiet.duration)).toBe("Outside the galaxy");
});
