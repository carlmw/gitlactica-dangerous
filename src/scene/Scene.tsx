import { Canvas, useFrame } from "@react-three/fiber";
import type { Player } from "../player";
import { settings } from "../settings";
import { type CameraGoal, CameraRig } from "./CameraRig";
import { Labels } from "./Labels";
import { Planets } from "./Planets";
import { Ships } from "./Ships";

const camera = { fov: settings.camera.fieldOfView, near: 0.1, far: 5000 };

type Props = {
  player: Player;
  goal: CameraGoal;
  followedPersonId: string | null;
  onSelect: (repoId: string) => void;
};

export function Scene({ player, goal, followedPersonId, onSelect }: Props) {
  return (
    <Canvas camera={camera}>
      <ambientLight intensity={0.5} />
      <directionalLight position={[2, 3, 1]} intensity={2.5} />
      {/* First, so that everything after it draws the same moment. */}
      <Clock player={player} />
      <Planets player={player} onSelect={onSelect} />
      <Ships player={player} />
      <CameraRig positions={player.getSchedule().positions} goal={goal} />
      {/* After the camera has moved, so that labels stay in place. */}
      <Labels player={player} repoId={goal.repoId} personId={followedPersonId} />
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
