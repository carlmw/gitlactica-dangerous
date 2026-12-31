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
import { ShipTargets } from "./ShipTargets";

const camera = { fov: settings.camera.fieldOfView, near: 0.1, far: 5000 };

type Props = {
  player: Player;
  goal: CameraGoal;
  onSelect: (repoId: string) => void;
  onFollow: (personId: string) => void;
};

export function Scene({ player, goal, onSelect, onFollow }: Props) {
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
      <ShipTargets player={player} posesRef={posesRef} radii={radii} onFollow={onFollow} />
      <CameraRig player={player} posesRef={posesRef} goal={goal} />
      {/* After the camera has moved, so that labels stay in place. */}
      <Labels
        player={player}
        posesRef={posesRef}
        radii={radii}
        repoId={goal.kind === "planet" ? goal.repoId : null}
        personId={goal.kind === "ship" ? goal.personId : null}
      />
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
