import { useFrame } from "@react-three/fiber";
import { type RefObject, useEffect, useMemo } from "react";
import type { Player } from "../player";
import type { Quality } from "../quality";
import { createBeamLines } from "./beamLines";
import { createBeamLook } from "./beamLook";
import type { PlanetRadii } from "./planetRadii";
import type { ShipPose } from "./shipPoses";

type Props = {
  player: Player;
  /** Where ships and planets are drawn this frame, which both set before this runs. */
  posesRef: RefObject<Map<string, ShipPose>>;
  radii: PlanetRadii;
  quality: Quality;
  /** For people who ask for less motion: nothing flashes. */
  isCalm: boolean;
};

/** Draws the code moving between ships and planets, without rendering React. */
export function Beams({ player, posesRef, radii, quality, isCalm }: Props) {
  const shipCount = player.history.people.length;
  const findLines = useMemo(() => createBeamLines(shipCount), [shipCount]);
  const look = useMemo(() => createBeamLook(shipCount, quality), [shipCount, quality]);
  useEffect(() => () => look.dispose(), [look]);

  // This also runs while paused, because ships still move when a setting changes.
  useFrame(() => {
    const { ships } = player.getGalaxy();
    const { positions } = player.getSchedule();
    const { screenTime } = player.getPlayback();
    const { lines, count } = findLines(ships, posesRef.current, radii, positions, screenTime, isCalm);
    look.draw(lines, count);
  });

  return <primitive object={look.group} />;
}
