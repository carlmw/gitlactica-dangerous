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

/**
 * Many moments share the last date, because it stops there while ships finish.
 * Going to it means the last of them, so that it looks the same as after playing
 * right through.
 */
export function seek(playback: Playback, schedule: Schedule, date: number): Playback {
  const isEnd = date >= schedule.history.end;
  return { ...playback, screenTime: isEnd ? schedule.duration : screenTimeAt(schedule, date) };
}

/** The date of the next commit that way, if there is one. */
export function stepDate({ screenTime }: Playback, schedule: Schedule, direction: Direction) {
  const { history } = schedule;
  const date = dateAt(schedule, screenTime);
  if (direction === "forwards") return commitDateAfter(history, date);
  // While ships finish, a commit that landed on the last date is already behind.
  const isFinishing = screenTime > screenTimeAt(schedule, history.end);
  return commitDateBefore(history, isFinishing ? date + 1 : date);
}

/**
 * Pauses as the next commit that way lands, even if that is on the last date.
 * Commits at the same moment are one step.
 */
export function step(playback: Playback, schedule: Schedule, direction: Direction): Playback {
  const date = stepDate(playback, schedule, direction);
  return date === undefined ? playback : pause({ ...playback, screenTime: screenTimeAt(schedule, date) });
}

/**
 * Keeps the date when the schedule is replaced by another for the same history.
 * While ships finish on the last date, it keeps how far through that is instead.
 */
export function changeSchedule(playback: Playback, from: Schedule, to: Schedule): Playback {
  const { screenTime } = playback;
  if (screenTime >= from.duration) return { ...playback, screenTime: to.duration };
  const [fromEnd, toEnd] = [from, to].map((each) => screenTimeAt(each, each.history.end)) as [number, number];
  if (screenTime < fromEnd) return { ...playback, screenTime: screenTimeAt(to, dateAt(from, screenTime)) };
  const share = (screenTime - fromEnd) / (from.duration - fromEnd);
  return { ...playback, screenTime: toEnd + share * (to.duration - toEnd) };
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
