import { useThree } from "@react-three/fiber";
import { type RefObject, useCallback, useEffect, useRef } from "react";
import type { Intersection, Raycaster } from "three";
import type { Player } from "../player";
import { settings } from "../settings";
import { pickShip } from "./pickShip";
import type { PlanetRadii } from "./planetRadii";
import type { ShipPose } from "./shipPoses";

type Props = {
  player: Player;
  /** Where the ships are drawn, and how large the planets are. */
  posesRef: RefObject<Map<string, ShipPose>>;
  radii: PlanetRadii;
  onFollow: (personId: string) => void;
};

/**
 * Makes ships clickable. They are too small and quick to click exactly, so this
 * is one unseen object that takes any press close enough to a ship. Presses that
 * it doesn't take go to the planets.
 */
export function ShipTargets({ player, posesRef, radii, onFollow }: Props) {
  const getState = useThree((state) => state.get);
  const canvas = useThree((state) => state.gl.domElement);
  /** The ship that was pressed. It may have moved on by the time of the click. */
  const pressed = useRef<string>(null);

  useEffect(() => {
    // This runs before the scene's own handler, which is on the canvas's parent.
    const startAgain = () => {
      pressed.current = null;
    };
    canvas.addEventListener("pointerdown", startAgain);
    return () => canvas.removeEventListener("pointerdown", startAgain);
  }, [canvas]);

  const pick = useCallback(() => {
    if (pressed.current !== null) return pressed.current;
    const { pointer, camera, size } = getState();
    const planets = player.getGalaxy().planets.map(({ repo, position, radius }) => ({
      position,
      radius: radii.get(repo.id) ?? radius,
    }));
    return pickShip(pointer, posesRef.current, planets, camera, size);
  }, [getState, player, posesRef, radii]);

  const raycast = useCallback(
    function (this: Intersection["object"], { ray }: Raycaster, hits: Intersection[]) {
      // At distance 0, so that it comes before any planet.
      if (pick() !== null) hits.push({ distance: 0, point: ray.origin.clone(), object: this });
    },
    [pick],
  );

  return (
    <object3D
      raycast={raycast}
      onPointerDown={() => {
        pressed.current = pick();
      }}
      onClick={(event) => {
        event.stopPropagation();
        const personId = pressed.current;
        if (personId !== null && event.delta <= settings.camera.clickPixels) onFollow(personId);
      }}
    />
  );
}
