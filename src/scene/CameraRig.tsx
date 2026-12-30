import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef } from "react";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { Vector } from "../galaxy/layout";
import { settings } from "../settings";
import { focusOn, overviewOf, type View, viewBetween } from "./views";

/** What the camera should go to. A new object starts a new flight. */
export type CameraGoal = { repoId: string | null };

type Props = { positions: Map<string, Vector>; goal: CameraGoal };

type Flight = { from: View; to: View; seconds: number };

/**
 * Orbits, pans and zooms by hand, and flies to a planet or the overview. It runs
 * on real time, so it works while the timeline is paused.
 */
export function CameraRig({ positions, goal }: Props) {
  const camera = useThree((state) => state.camera);
  const canvas = useThree((state) => state.gl.domElement);
  const getState = useThree((state) => state.get);
  const controls = useRef<OrbitControls>(null);
  const flight = useRef<Flight>(null);
  const hasOpened = useRef(false);

  useLayoutEffect(() => {
    const orbit = new OrbitControls(camera, canvas);
    orbit.enableDamping = true;
    orbit.minDistance = settings.camera.closest;
    // Taking hold of the camera stops any flight.
    orbit.addEventListener("start", () => {
      flight.current = null;
    });
    controls.current = orbit;
    hasOpened.current = false;
    return () => {
      orbit.dispose();
      controls.current = null;
    };
  }, [camera, canvas]);

  useEffect(() => {
    const orbit = controls.current;
    if (!orbit) return;
    const { width, height } = getState().size;
    const aspect = width / height;
    const overview = overviewOf([...positions.values()], aspect);
    orbit.maxDistance = distanceOf(overview) * settings.camera.furthest;

    const from: View = { position: camera.position.toArray(), target: orbit.target.toArray() };
    const planet = goal.repoId === null ? undefined : positions.get(goal.repoId);
    if (planet) {
      flight.current = { from, to: focusOn(planet, from, aspect), seconds: 0 };
    } else if (hasOpened.current) {
      flight.current = { from, to: overview, seconds: 0 };
    } else {
      // The first overview is where the camera starts, so there is no flight.
      flight.current = { from: overview, to: overview, seconds: 0 };
    }
    hasOpened.current = true;
  }, [camera, getState, goal, positions]);

  useFrame((_state, seconds) => {
    const orbit = controls.current;
    if (!orbit) return;
    const current = flight.current;
    if (current) {
      current.seconds += seconds;
      const progress = current.seconds / settings.camera.flightSeconds;
      const view = viewBetween(current.from, current.to, progress);
      camera.position.set(...view.position);
      orbit.target.set(...view.target);
      if (progress >= 1) flight.current = null;
    }
    orbit.update();
  });

  return null;
}

function distanceOf({ position, target }: View) {
  return Math.hypot(...position.map((value, axis) => value - (target[axis] ?? 0)));
}
