import { Canvas, useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import type { Player } from "../player";
import { settings } from "../settings";
import { Beams } from "./Beams";
import { type CameraGoal, CameraRig } from "./CameraRig";
import { Labels } from "./Labels";
import { createPlanetRadii } from "./planetRadii";
import { Planets } from "./Planets";
import type { ShipPose } from "./shipPoses";
import { Ships } from "./Ships";

const camera = { fov: settings.camera.fieldOfView, near: 0.1, far: 5000 };

type Props = {
  player: Player;
  goal: CameraGoal;
  followedPersonId: string | null;
  onSelect: (repoId: string) => void;
};

export function Scene({ player, goal, followedPersonId, onSelect }: Props) {
  const posesRef = useRef(new Map<string, ShipPose>());
  const [radii] = useState(createPlanetRadii);
  return (
    <Canvas camera={camera}>
      <ambientLight intensity={0.5} />
      <directionalLight position={[2, 3, 1]} intensity={2.5} />
      {/* First, so that everything after it draws the same moment. */}
      <Clock player={player} />
      <Planets player={player} radii={radii} onSelect={onSelect} />
      <Ships player={player} posesRef={posesRef} />
      <Beams player={player} posesRef={posesRef} radii={radii} />
      <CameraRig positions={player.getSchedule().positions} goal={goal} />
      {/* After the camera has moved, so that labels stay in place. */}
      <Labels player={player} posesRef={posesRef} repoId={goal.repoId} personId={followedPersonId} />
    </Canvas>
  );
}

/** Moves time on, once a frame. */
function Clock({ player }: { player: Player }) {
  useFrame((_state, seconds) => {
    player.advance(Math.min(seconds, settings.playback.longestFrameSeconds));
  });
  return null;
}
