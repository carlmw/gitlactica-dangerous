import { useFrame } from "@react-three/fiber";
import { type RefObject, useEffect, useMemo } from "react";
import type { Vector3 } from "three";
import type { Player } from "../player";
import type { Quality } from "../quality";
import type { PlanetRadii } from "./planetRadii";
import { createShipLook } from "./shipLook";
import { createShipPoses, type ShipPose } from "./shipPoses";
import { starlightAt } from "./starlight";

type Props = {
  player: Player;
  /** Set each frame to where the ships are drawn, for whatever is drawn after them. */
  posesRef: RefObject<Map<string, ShipPose>>;
  /** How large planets are drawn, because ships go dark in their shadows. */
  radii: PlanetRadii;
  quality: Quality;
  /** For people who ask for less motion: jumps don't flash. */
  isCalm: boolean;
};

/** Draws the ships at the current moment without rendering React. */
export function Ships({ player, posesRef, radii, quality, isCalm }: Props) {
  const { people } = player.history;
  const { positions } = player.getSchedule();
  const update = useMemo(() => createShipPoses(positions), [positions]);
  const look = useMemo(() => createShipLook(people, quality), [people, quality]);
  useEffect(() => () => look.dispose(), [look]);

  // This also runs while paused, because ships still move when a setting changes.
  useFrame((_state, seconds) => {
    const { ships, planets } = player.getGalaxy();
    const drawnPlanets = radii.drawn(planets);
    const poses = update(ships, player.getSchedule(), seconds);
    posesRef.current = poses;
    const lightAt = (place: Vector3) => starlightAt(place.toArray(), drawnPlanets);
    look.draw(ships, poses, lightAt, player.getPlayback().screenTime, isCalm);
  });

  return <primitive object={look.group} />;
}
