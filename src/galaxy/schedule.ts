import type { History, Repo } from "../history/types";
import { settings as allSettings } from "../settings";
import { factsAt } from "./facts";
import { layoutPlanets, type Vector } from "./layout";
import { drawnRadius } from "./radius";
import {
  createTimeMap,
  dateAtTime,
  isSkippingAtTime,
  type Stretch,
  timeAtDate,
  type TimeMap,
} from "./timeMap";

const { playback: playbackSettings } = allSettings;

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

const layouts = new WeakMap<History, Map<string, Vector>>();

export function buildSchedule(history: History, settings: ScheduleSettings): Schedule {
  let positions = layouts.get(history);
  if (!positions) {
    positions = layoutPlanets(history.repos);
    layouts.set(history, positions);
  }
  const timeMap = createTimeMap(history.start, stretchesOf(history, settings));
  return { history, settings, duration: timeMap.duration, timeMap, positions };
}

/** Splits a history into the quiet periods to skip and the stretches between them. */
function* stretchesOf(history: History, { speed, skipsQuiet }: ScheduleSettings): Generator<Stretch> {
  const { quietAfter, quietSeconds } = playbackSettings;
  /** Where the stretch at normal speed began. */
  let from = history.start;
  let previous = history.start;
  const times = history.events.map(({ time }) => time);
  for (const time of [...times, history.end]) {
    const gap = time - previous;
    if (skipsQuiet && gap > quietAfter && gap / speed > quietSeconds) {
      if (previous > from) yield { toDate: previous, seconds: (previous - from) / speed };
      yield { toDate: time, seconds: quietSeconds, isSkipped: true };
      from = time;
    }
    previous = time;
  }
  if (previous > from) yield { toDate: previous, seconds: (previous - from) / speed };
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
