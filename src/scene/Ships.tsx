import { useFrame } from "@react-three/fiber";
import { type RefObject, useMemo, useRef } from "react";
import { BoxGeometry, ConeGeometry, type InstancedMesh, Matrix4, Vector3 } from "three";
import type { Person } from "../history/types";
import type { Player } from "../player";
import { settings } from "../settings";
import { createShipPoses, type ShipPose, stretchOf } from "./shipPoses";

const HIDDEN = new Matrix4().makeScale(0, 0, 0);
const { length } = settings.ships;

type Kind = Person["kind"];

type Props = {
  player: Player;
  /** Set each frame to where the ships are drawn, for whatever is drawn after them. */
  posesRef: RefObject<Map<string, ShipPose>>;
};

/** Simple shapes for now, with one draw call for people and one for bots. */
export function Ships({ player, posesRef }: Props) {
  const { people } = player.history;
  const { positions } = player.getSchedule();
  /** Each person keeps the same place in the mesh for their kind. */
  const places = useMemo(() => {
    const counts: Record<Kind, number> = { human: 0, bot: 0 };
    const byId = new Map(people.map(({ id, kind }) => [id, { kind, index: counts[kind]++ }]));
    return { counts, byId };
  }, [people]);
  const meshes = useRef<Record<Kind, InstancedMesh | null>>({ human: null, bot: null });
  const shapes = useMemo(
    () => ({
      // A dart, turned to lie along z.
      human: new ConeGeometry(length * 0.3, length, 4).rotateX(Math.PI / 2),
      bot: new BoxGeometry(length * 0.5, length * 0.5, length * 0.7),
    }),
    [],
  );
  const update = useMemo(() => createShipPoses(positions), [positions]);
  const matrix = useMemo(() => new Matrix4(), []);
  const scale = useMemo(() => new Vector3(), []);

  // This also runs while paused, because ships still move when a setting changes.
  useFrame((_state, seconds) => {
    const { ships } = player.getGalaxy();
    const poses = update(ships, player.getSchedule(), seconds);
    posesRef.current = poses;
    for (const mesh of Object.values(meshes.current)) {
      if (!mesh) continue;
      for (let index = 0; index < mesh.count; index++) mesh.setMatrixAt(index, HIDDEN);
      mesh.instanceMatrix.needsUpdate = true;
    }
    for (const ship of ships) {
      const place = places.byId.get(ship.person.id);
      const pose = poses.get(ship.person.id);
      const mesh = place && meshes.current[place.kind];
      if (!mesh || !pose) continue;
      scale.set(1, 1, stretchOf(ship));
      mesh.setMatrixAt(place.index, matrix.compose(pose.position, pose.quaternion, scale));
    }
  });

  return (
    <>
      <instancedMesh
        ref={(mesh) => {
          meshes.current.human = mesh;
        }}
        args={[shapes.human, undefined, places.counts.human]}
        frustumCulled={false}
      >
        <meshStandardMaterial color="#e8f1ff" emissive="#4f9dff" emissiveIntensity={0.6} flatShading />
      </instancedMesh>
      <instancedMesh
        ref={(mesh) => {
          meshes.current.bot = mesh;
        }}
        args={[shapes.bot, undefined, places.counts.bot]}
        frustumCulled={false}
      >
        <meshStandardMaterial color="#ffd9a8" emissive="#ff8a1f" emissiveIntensity={0.6} flatShading />
      </instancedMesh>
    </>
  );
}
