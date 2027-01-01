import type { Player } from "../player";
import { settings } from "../settings";
import type { Shortcut } from "../shortcuts";
import { formatDate } from "./dates";

/**
 * What a shortcut did, for screen readers, since the focus isn't on the control
 * that changed. Null if something else says it, or there is nothing to say.
 */
export function announcementFor(shortcut: Shortcut, player: Player): string | null {
  switch (shortcut) {
    case "playOrPause":
      return player.getPlayback().isPlaying ? "Playing" : `Paused at ${formatDate(player.getDate())}`;
    case "previousCommit":
    case "nextCommit":
      return formatDate(player.getDate());
    case "slower":
    case "faster": {
      const { speed } = player.getSchedule().settings;
      return settings.playback.speeds.find(({ perSecond }) => perSecond === speed)?.label ?? null;
    }
    default:
      return null;
  }
}
