import type { History, Repo } from "../history/types";
import { drawnSizeAt, type Growth, growthOf } from "./drawnSize";
import { factsAt } from "./facts";
import { layoutPlanets, type Vector } from "./layout";
import { drawnRadius } from "./radius";
import { addStays, type Ship, shipAt, type ShipSchedule, visitsStartedBy } from "./ships";
import {
  createTimeMap,
  dateAtTime,
  isSkippingAtTime,
  timeAtDate,
  type TimeMap,
} from "./timeMap";
import { type Action, planVisits } from "./visits";

export type ScheduleSettings = {
  /** Milliseconds of history per second of screen time. */
  speed: number;
  /** Whether quiet periods are cut short. */
  skipsQuiet: boolean;
};

/** How a history is played. Screen time is in seconds, from 0 to `duration`. */
export type Schedule = {
  history: History;
  settings: ScheduleSettings;
  duration: number;
  timeMap: TimeMap;
  /**
   * Where every repo's planet is, including those not created yet. This is the
   * same object in every schedule for a history.
   */
  positions: Map<string, Vector>;
  /** Each person's ship, in the history's order, with everything it does. */
  ships: ShipSchedule[];
  /** When each commit lands and is acted out, in the history's order. */
  actions: Action[];
  /** How each planet's drawn size changes, by repo id. */
  growth: Map<string, Growth>;
};

/** Everything the scene draws at one moment. */
export type Galaxy = {
  date: number;
  /** One for each repo that exists. */
  planets: Planet[];
  /** One for each person whose ship is in the galaxy, or on its way in or out. */
  ships: Ship[];
};

export type Planet = {
  repo: Repo;
  position: Vector;
  /** Lines of code. */
  trueSize: number;
  /** Follows the drawn size, which catches up with the true size as beams play. */
  radius: number;
};

const layouts = new WeakMap<History, Map<string, Vector>>();

export function buildSchedule(history: History, settings: ScheduleSettings): Schedule {
  let positions = layouts.get(history);
  if (!positions) {
    positions = layoutPlanets(history.repos);
    layouts.set(history, positions);
  }
  const { stretches, ships, actions } = planVisits(history, settings);
  const timeMap = createTimeMap(history.start, stretches);
  return {
    history,
    settings,
    duration: timeMap.duration,
    timeMap,
    positions,
    ships: addStays(ships, positions),
    actions,
    growth: growthOf(history.repos, actions),
  };
}

export function dateAt({ timeMap }: Schedule, screenTime: number) {
  return dateAtTime(timeMap, screenTime);
}

/** The first screen time with this date. See `timeAtDate`. */
export function screenTimeAt({ timeMap }: Schedule, date: number) {
  return timeAtDate(timeMap, date);
}

/** Whether a quiet period is being cut short. */
export function isSkippingAt({ timeMap }: Schedule, screenTime: number) {
  return isSkippingAtTime(timeMap, screenTime);
}

/** The ids of commits that have landed but not yet been acted out. */
export function waitingAt(schedule: Schedule, screenTime: number): Set<string> {
  const date = dateAt(schedule, screenTime);
  const waiting = new Set<string>();
  for (const { visits } of schedule.ships) {
    // Visits are in the order that their first commits land.
    for (let i = visitsStartedBy(visits, screenTime) - 1; i < visits.length; i++) {
      const visit = visits[i];
      if (!visit) continue;
      const landed = visit.actions.filter(({ commit }) => commit.time <= date);
      if (landed.length === 0) break;
      for (const { commit, actsAt } of landed) if (actsAt > screenTime) waiting.add(commit.id);
    }
  }
  return waiting;
}

export function galaxyAt(schedule: Schedule, screenTime: number): Galaxy {
  const { history, positions, growth } = schedule;
  const date = dateAt(schedule, screenTime);
  const { trueSizes } = factsAt(history, date);
  return {
    date,
    planets: history.repos.flatMap((repo) => {
      const trueSize = trueSizes.get(repo.id);
      const position = positions.get(repo.id);
      const change = growth.get(repo.id);
      if (trueSize === undefined || !position || !change) return [];
      return [{ repo, position, trueSize, radius: drawnRadius(drawnSizeAt(change, screenTime)) }];
    }),
    ships: schedule.ships.flatMap((ship) => shipAt(ship, screenTime) ?? []),
  };
}
