import { advance, atStart, pause, play, type Playback, seek, setHeld } from "./galaxy/playback";
import type { Schedule } from "./galaxy/schedule";

/**
 * Holds the playback state outside React. The scene reads it every frame, and
 * only the components that show it subscribe to changes.
 */
export type Player = ReturnType<typeof createPlayer>;

export function createPlayer(schedule: Schedule) {
  let playback = atStart;
  const listeners = new Set<() => void>();

  function update(next: Playback) {
    if (next === playback) return;
    playback = next;
    for (const listener of listeners) listener();
  }

  return {
    schedule,
    getPlayback: () => playback,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    play: () => update(play(playback, schedule)),
    pause: () => update(pause(playback)),
    seek: (date: number) => update(seek(playback, schedule, date)),
    setHeld: (isHeld: boolean) => update(setHeld(playback, isHeld)),
    advance: (seconds: number) => update(advance(playback, schedule, seconds)),
  };
}
