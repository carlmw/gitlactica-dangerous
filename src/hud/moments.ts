import { type Galaxy, type Schedule, waitingAt } from "../galaxy/schedule";
import type { Player } from "../player";
import { settings } from "../settings";

/** What the text describes. All of it is from the same moment, so panels agree. */
export type Moment = {
  schedule: Schedule;
  screenTime: number;
  galaxy: Galaxy;
  date: number;
  /** The ids of commits that have landed but not been acted out. */
  waiting: Set<string>;
  isRunning: boolean;
  /** Goes up when the moment changes by more than playback would. */
  jumps: number;
};

/**
 * Gives the moment to show as text. During playback it changes a few times a
 * second, because nobody can read any faster. Otherwise it is always exact.
 */
export function createMoments(player: Player) {
  let shown: Moment | null = null;

  return function getMoment(): Moment {
    const schedule = player.getSchedule();
    const { screenTime, isPlaying, isHeld } = player.getPlayback();
    const isRunning = isPlaying && !isHeld;
    let jumps = 0;
    if (shown) {
      const passed = Math.abs(screenTime - shown.screenTime);
      const isSame = schedule === shown.schedule && isRunning === shown.isRunning;
      const { updateSeconds } = settings.reading;
      if (isSame && (isRunning ? passed < updateSeconds : passed === 0)) return shown;
      const isJump =
        schedule !== shown.schedule ||
        passed > updateSeconds + settings.playback.longestFrameSeconds;
      jumps = shown.jumps + (isJump ? 1 : 0);
    }
    const galaxy = player.getGalaxy();
    const waiting = waitingAt(schedule, screenTime);
    shown = { schedule, screenTime, galaxy, date: galaxy.date, waiting, isRunning, jumps };
    return shown;
  };
}
