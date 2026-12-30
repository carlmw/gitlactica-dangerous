import type { History, Repo } from "../history/types";
import { factsAt } from "./facts";
import { layoutPlanets, type Vector } from "./layout";
import { drawnRadius } from "./radius";

export type ScheduleSettings = {
  /** Milliseconds of history per second of screen time. */
  speed: number;
};

/** How a history is played. Screen time is in seconds, from 0 to `duration`. */
export type Schedule = {
  history: History;
  settings: ScheduleSettings;
  duration: number;
  /** Where every repo's planet is, including those not created yet. */
  positions: Map<string, Vector>;
};

/** Everything the scene draws at one moment. */
export type Galaxy = {
  date: number;
  /** One for each repo that exists. */
  planets: Planet[];
};

export type Planet = {
  repo: Repo;
  position: Vector;
  /** Lines of code. */
  trueSize: number;
  radius: number;
};

export function buildSchedule(history: History, { speed }: ScheduleSettings): Schedule {
  return {
    history,
    settings: { speed },
    duration: (history.end - history.start) / speed,
    positions: layoutPlanets(history.repos),
  };
}

export function dateAt({ history, settings }: Schedule, screenTime: number) {
  // Dates are whole milliseconds, so going to a commit's date always includes it.
  const date = Math.round(history.start + screenTime * settings.speed);
  return Math.min(Math.max(date, history.start), history.end);
}

export function screenTimeAt({ history, settings, duration }: Schedule, date: number) {
  return Math.min(Math.max((date - history.start) / settings.speed, 0), duration);
}

export function galaxyAt(schedule: Schedule, screenTime: number): Galaxy {
  const { history, positions } = schedule;
  const date = dateAt(schedule, screenTime);
  const { trueSizes } = factsAt(history, date);
  return {
    date,
    planets: history.repos.flatMap((repo) => {
      const trueSize = trueSizes.get(repo.id);
      const position = positions.get(repo.id);
      if (trueSize === undefined || !position) return [];
      return [{ repo, position, trueSize, radius: drawnRadius(trueSize) }];
    }),
  };
}
