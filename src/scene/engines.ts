import { ease } from "../ease";
import type { Ship } from "../galaxy/ships";
import { settings } from "../settings";

const { leaveSeconds, jumpSeconds, enterSeconds } = settings.ships;
const { cruise, flashSeconds, sparkTurnsPerSecond } = settings.engines;

/** How a ship's engines look at a moment. Everything is from 0 to 1. */
export type EngineState = {
  /** How hard they are working. Never 0. */
  thrust: number;
  /** A flash as a jump starts, and another as it ends. */
  flash: number;
  /** How bright the streak is that the ship leaves during a jump. */
  streak: number;
};

/** This only follows how the ship moves. Nothing here changes where it is or when. */
export function enginesOf({ phase, progress }: Pick<Ship, "phase" | "progress">): EngineState {
  const working = (share: number) => cruise + (1 - cruise) * ease(share);
  switch (phase) {
    case "orbit":
      return { thrust: cruise, flash: 0, streak: 0 };
    case "leave":
      return { thrust: working(progress), flash: flashAt((1 - progress) * leaveSeconds), streak: 0 };
    case "jump":
      return {
        thrust: 1,
        flash: flashAt(Math.min(progress, 1 - progress) * jumpSeconds),
        streak: Math.sin(Math.PI * progress),
      };
    case "enter":
      return { thrust: working(1 - progress), flash: flashAt(progress * enterSeconds), streak: 0 };
  }
}

/** `seconds` is how far it is from the start or end of the jump, before or after. */
function flashAt(seconds: number) {
  return ease(Math.max(1 - seconds / flashSeconds, 0));
}

/**
 * How far a spark has drifted behind an engine, from 0 to just under 1, when it
 * burns out and starts again. It follows screen time, so a moment always looks the same.
 */
export function sparkAt(time: number, index: number, count: number) {
  const turns = time * sparkTurnsPerSecond + index / count;
  return turns - Math.floor(turns);
}
