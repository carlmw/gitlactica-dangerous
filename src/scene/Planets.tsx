import { type ThreeEvent, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Mesh } from "three";
import { galaxyAt, type Schedule } from "../galaxy/schedule";
import type { Player } from "../player";
import { settings } from "../settings";

type Props = { player: Player; onSelect: (repoId: string) => void };

/** Moves time on, then draws the galaxy at that moment without rendering React. */
export function Planets({ player, onSelect }: Props) {
  const { history } = player;
  const { positions } = player.getSchedule();
  const meshes = useRef(new Map<string, Mesh>());
  const drawn = useRef<{ schedule: Schedule; screenTime: number } | null>(null);

  useFrame((_state, seconds) => {
    player.advance(Math.min(seconds, settings.playback.longestFrameSeconds));
    const schedule = player.getSchedule();
    const { screenTime } = player.getPlayback();
    if (drawn.current?.schedule === schedule && drawn.current.screenTime === screenTime) return;

    const galaxy = galaxyAt(schedule, screenTime);
    drawn.current = { schedule, screenTime };
    for (const mesh of meshes.current.values()) mesh.visible = false;
    for (const { repo, radius } of galaxy.planets) {
      const mesh = meshes.current.get(repo.id);
      if (!mesh) continue;
      mesh.visible = true;
      mesh.scale.setScalar(radius);
    }
  });

  function select(event: ThreeEvent<MouseEvent>, repoId: string) {
    // Hidden planets still receive clicks, so let those through to what's behind.
    if (!event.object.visible) return;
    event.stopPropagation();
    if (event.delta <= settings.camera.clickPixels) onSelect(repoId);
  }

  return history.repos.map(({ id }) => (
    <mesh
      key={id}
      ref={(mesh) => {
        if (!mesh) return;
        meshes.current.set(id, mesh);
        return () => {
          meshes.current.delete(id);
        };
      }}
      position={positions.get(id)}
      visible={false}
      onClick={(event) => select(event, id)}
    >
      <sphereGeometry args={[1, 48, 32]} />
      <meshStandardMaterial color="#8fa3bf" roughness={0.9} />
    </mesh>
  ));
}
