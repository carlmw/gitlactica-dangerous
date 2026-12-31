import { commitDateAfter, commitDateBefore } from "./facts";
import { dateAt, type Schedule, screenTimeAt } from "./schedule";

export type Direction = "forwards" | "backwards";

export type Playback = {
  /**
   * Seconds into the schedule. This is what is kept, not the date, because the
   * date can stop while screen time goes on.
   */
  screenTime: number;
  isPlaying: boolean;
  direction: Direction;
  /** Whether the date slider is being dragged, which makes time wait. */
  isHeld: boolean;
};

export const atStart: Playback = {
  screenTime: 0,
  isPlaying: false,
  direction: "forwards",
  isHeld: false,
};

/** If there is nothing left to play in that direction, starts from the other end. */
export function play(
  playback: Playback,
  { duration }: Schedule,
  direction: Direction = "forwards",
): Playback {
  let { screenTime } = playback;
  if (direction === "forwards" && screenTime >= duration) screenTime = 0;
  if (direction === "backwards" && screenTime <= 0) screenTime = duration;
  return { ...playback, screenTime, direction, isPlaying: true };
}

export function pause(playback: Playback): Playback {
  return { ...playback, isPlaying: false };
}

export function seek(playback: Playback, schedule: Schedule, date: number): Playback {
  return { ...playback, screenTime: screenTimeAt(schedule, date) };
}

/** The date of the next commit that way, if there is one. */
export function stepDate({ screenTime }: Playback, schedule: Schedule, direction: Direction) {
  const date = dateAt(schedule, screenTime);
  return direction === "forwards"
    ? commitDateAfter(schedule.history, date)
    : commitDateBefore(schedule.history, date);
}

/** Pauses at the next commit that way. Commits at the same moment are one step. */
export function step(playback: Playback, schedule: Schedule, direction: Direction): Playback {
  const date = stepDate(playback, schedule, direction);
  return date === undefined ? playback : pause(seek(playback, schedule, date));
}

/**
 * Keeps the date when the schedule is replaced by another for the same history. If
 * playback had finished it stays finished, although the date got there earlier.
 */
export function changeSchedule(playback: Playback, from: Schedule, to: Schedule): Playback {
  if (playback.screenTime >= from.duration) return { ...playback, screenTime: to.duration };
  return seek(playback, to, dateAt(from, playback.screenTime));
}

export function setHeld(playback: Playback, isHeld: boolean): Playback {
  return { ...playback, isHeld };
}

/** Moves on or back by this many seconds, and pauses at either end. */
export function advance(playback: Playback, { duration }: Schedule, seconds: number): Playback {
  if (!playback.isPlaying || playback.isHeld) return playback;
  if (playback.direction === "backwards") {
    const screenTime = Math.max(playback.screenTime - seconds, 0);
    return { ...playback, screenTime, isPlaying: screenTime > 0 };
  }
  const screenTime = Math.min(playback.screenTime + seconds, duration);
  return { ...playback, screenTime, isPlaying: screenTime < duration };
}
