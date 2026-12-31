import { type ThreeEvent, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Mesh } from "three";
import type { Player } from "../player";
import { settings } from "../settings";
import type { PlanetRadii } from "./planetRadii";

type Props = {
  player: Player;
  /** Brought up to date each frame, for whatever is drawn after the planets. */
  radii: PlanetRadii;
  onSelect: (repoId: string) => void;
};

/** Draws the planets at the current moment without rendering React. */
export function Planets({ player, radii, onSelect }: Props) {
  const { history } = player;
  const { positions } = player.getSchedule();
  const meshes = useRef(new Map<string, Mesh>());

  // This also runs while paused, because planets still ease when a setting changes.
  useFrame((_state, seconds) => {
    const { planets } = player.getGalaxy();
    radii.update(planets, player.getSchedule(), seconds);
    for (const mesh of meshes.current.values()) mesh.visible = false;
    for (const { repo, radius } of planets) {
      const mesh = meshes.current.get(repo.id);
      if (!mesh) continue;
      mesh.visible = true;
      mesh.scale.setScalar(radii.get(repo.id) ?? radius);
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
