import { type Schedule, screenTimeAt } from "./schedule";

export type Playback = {
  /** Seconds into the schedule. */
  screenTime: number;
  isPlaying: boolean;
  /** Whether the date slider is being dragged, which makes time wait. */
  isHeld: boolean;
};

export const atStart: Playback = { screenTime: 0, isPlaying: false, isHeld: false };

/** Starts again from the beginning if it is already at the end. */
export function play(playback: Playback, { duration }: Schedule): Playback {
  const screenTime = playback.screenTime >= duration ? 0 : playback.screenTime;
  return { ...playback, screenTime, isPlaying: true };
}

export function pause(playback: Playback): Playback {
  return { ...playback, isPlaying: false };
}

export function seek(playback: Playback, schedule: Schedule, date: number): Playback {
  return { ...playback, screenTime: screenTimeAt(schedule, date) };
}

export function setHeld(playback: Playback, isHeld: boolean): Playback {
  return { ...playback, isHeld };
}

/** Moves on by this many seconds, and pauses at the end. */
export function advance(playback: Playback, { duration }: Schedule, seconds: number): Playback {
  if (!playback.isPlaying || playback.isHeld) return playback;
  const screenTime = Math.min(playback.screenTime + seconds, duration);
  return { ...playback, screenTime, isPlaying: screenTime < duration };
}
