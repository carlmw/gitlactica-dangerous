import { Canvas } from "@react-three/fiber";
import type { Player } from "../player";
import { settings } from "../settings";
import { type CameraGoal, CameraRig } from "./CameraRig";
import { Planets } from "./Planets";

const camera = { fov: settings.camera.fieldOfView, near: 0.1, far: 5000 };

type Props = { player: Player; goal: CameraGoal; onSelect: (repoId: string) => void };

export function Scene({ player, goal, onSelect }: Props) {
  return (
    <Canvas camera={camera}>
      <ambientLight intensity={0.5} />
      <directionalLight position={[2, 3, 1]} intensity={2.5} />
      <Planets player={player} onSelect={onSelect} />
      <CameraRig positions={player.getSchedule().positions} goal={goal} />
    </Canvas>
  );
}
