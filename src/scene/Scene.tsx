import { Canvas, useFrame } from "@react-three/fiber";
import type { Player } from "../player";
import { settings } from "../settings";
import { type CameraGoal, CameraRig } from "./CameraRig";
import { Planets } from "./Planets";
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
  return (
    <Canvas camera={camera}>
      <ambientLight intensity={0.5} />
      <directionalLight position={[2, 3, 1]} intensity={2.5} />
      {/* First, so that everything after it draws the same moment. */}
      <Clock player={player} />
      <Planets player={player} onSelect={onSelect} />
      <Ships player={player} />
      <ShipTargets player={player} onFollow={onFollow} />
      <CameraRig player={player} goal={goal} />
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
