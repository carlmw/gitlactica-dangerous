import type { History } from "./history/types";
import {
  advance,
  atStart,
  changeSchedule,
  type Direction,
  pause,
  play,
  type Playback,
  seek,
  setHeld,
  step,
  stepDate,
} from "./galaxy/playback";
import {
  buildSchedule,
  dateAt,
  type Galaxy,
  galaxyAt,
  isSkippingAt,
  type Schedule,
  type ScheduleSettings,
} from "./galaxy/schedule";

/**
 * Holds the schedule and playback state outside React. The scene reads it every
 * frame, and only the components that show it subscribe to changes.
 */
export type Player = ReturnType<typeof createPlayer>;

/** Opens paused. A date outside the history goes to its nearest end. */
export function createPlayer(
  history: History,
  settings: ScheduleSettings,
  openAt: number = history.start,
) {
  let schedule = buildSchedule(history, settings);
  let playback = seek(atStart, schedule, openAt);
  let latest: { schedule: Schedule; screenTime: number; galaxy: Galaxy } | null = null;
  const listeners = new Set<() => void>();

  function update(next: Playback) {
    if (next === playback) return;
    playback = next;
    for (const listener of listeners) listener();
  }

  return {
    history,
    /** Replaced when the settings change, so don't hold on to it. */
    getSchedule: () => schedule,
    getPlayback: () => playback,
    /** The same object until the moment or the schedule changes. */
    getGalaxy() {
      const { screenTime } = playback;
      if (latest?.schedule !== schedule || latest.screenTime !== screenTime) {
        latest = { schedule, screenTime, galaxy: galaxyAt(schedule, screenTime) };
      }
      return latest.galaxy;
    },
    getDate: () => dateAt(schedule, playback.screenTime),
    /** Whether a quiet period is going by, cut short, right now. */
    isSkipping: () =>
      playback.isPlaying && !playback.isHeld && isSkippingAt(schedule, playback.screenTime),
    canStep: (direction: Direction) => stepDate(playback, schedule, direction) !== undefined,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    play: (direction?: Direction) => update(play(playback, schedule, direction)),
    pause: () => update(pause(playback)),
    seek: (date: number) => update(seek(playback, schedule, date)),
    step: (direction: Direction) => update(step(playback, schedule, direction)),
    setHeld: (isHeld: boolean) => update(setHeld(playback, isHeld)),
    advance: (seconds: number) => update(advance(playback, schedule, seconds)),
    /** Builds a new schedule and keeps the date. */
    changeSettings(changes: Partial<ScheduleSettings>) {
      const next = { ...schedule.settings, ...changes };
      const { speed, skipsQuiet } = schedule.settings;
      if (next.speed === speed && next.skipsQuiet === skipsQuiet) return;
      const from = schedule;
      schedule = buildSchedule(history, next);
      update(changeSchedule(playback, from, schedule));
    },
  };
}
