import { useSyncExternalStore } from "react";
import type { Player } from "../player";
import type { Moment } from "./moments";

export type MomentProps = { player: Player; getMoment: () => Moment };

/** Renders again only when the text should change. See `createMoments`. */
export function useMoment({ player, getMoment }: MomentProps) {
  return useSyncExternalStore(player.subscribe, getMoment, getMoment);
}
