import { useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useLayoutEffect, useMemo, useRef } from "react";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { Player } from "../player";
import { settings } from "../settings";
import { createCameraMotion } from "./cameraMotion";
import { glideShare } from "./glide";
import type { ShipPose } from "./shipPoses";
import { overviewOf, type View } from "./views";

/** What the camera should go to. A new object starts a new flight. */
export type CameraGoal =
  | { kind: "overview" }
  | { kind: "planet"; repoId: string }
  | { kind: "ship"; personId: string };

type Props = {
  player: Player;
  /** Where the ships were drawn this frame. */
  posesRef: RefObject<Map<string, ShipPose>>;
  goal: CameraGoal;
};

/**
 * Orbits, pans and zooms by hand, and otherwise goes where `createCameraMotion`
 * says. It runs on real time, so it works while the timeline is paused.
 */
export function CameraRig({ player, posesRef, goal }: Props) {
  const { positions } = player.getSchedule();
  const camera = useThree((state) => state.camera);
  const canvas = useThree((state) => state.gl.domElement);
  const getState = useThree((state) => state.get);
  const controls = useRef<OrbitControls>(null);
  const motion = useMemo(() => createCameraMotion(positions), [positions]);

  useLayoutEffect(() => {
    const orbit = new OrbitControls(camera, canvas);
    orbit.enableDamping = true;
    orbit.minDistance = settings.camera.closest;
    controls.current = orbit;
    return () => {
      orbit.dispose();
      controls.current = null;
    };
  }, [camera, canvas]);

  // Before the first frame, so that the camera opens in the right place.
  useLayoutEffect(() => motion.goTo(goal), [goal, motion]);

  useFrame((_state, seconds) => {
    const orbit = controls.current;
    if (!orbit) return;
    const { width, height } = getState().size;
    const aspect = width / height;
    orbit.maxDistance =
      distanceOf(overviewOf([...positions.values()], aspect)) * settings.camera.furthest;

    const current = () => ({ position: camera.position.toArray(), target: orbit.target.toArray() });
    const view = motion.update({
      view: current(),
      ships: player.getGalaxy().ships,
      poses: posesRef.current,
      schedule: player.getSchedule(),
      aspect,
      seconds,
    });
    if (view) {
      camera.position.set(...view.position);
      orbit.target.set(...view.target);
    }
    orbit.dampingFactor = glideShare(seconds);
    orbit.update();
    motion.settled(current());
  });

  return null;
}

function distanceOf({ position, target }: View) {
  return Math.hypot(...position.map((value, axis) => value - (target[axis] ?? 0)));
}
