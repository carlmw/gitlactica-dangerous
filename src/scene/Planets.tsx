import { type ThreeEvent, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { type Group, Quaternion, SphereGeometry, Vector3 } from "three";
import type { Vector } from "../galaxy/layout";
import type { Repo } from "../history/types";
import type { Player } from "../player";
import type { Quality } from "../quality";
import { settings } from "../settings";
import { createCloudDrift } from "./cloudDrift";
import { AIR_HEIGHT, CLOUD_HEIGHT, createPlanetMaterials, type PlanetValues } from "./look/planetMaterials";
import { planetLook } from "./planetLook";
import type { PlanetRadii } from "./planetRadii";
import { STAR } from "./starlight";

type Props = {
  player: Player;
  /** Brought up to date each frame, for whatever is drawn after the planets. */
  radii: PlanetRadii;
  quality: Quality;
  onSelect: (repoId: string) => void;
};

/** Draws the planets at the current moment without rendering React. */
export function Planets({ player, radii, quality, onSelect }: Props) {
  const { repos } = player.history;
  const { positions } = player.getSchedule();
  const groups = useRef(new Map<string, Group>());
  const planets = useMemo(
    () => repos.map((repo) => createPlanet(repo, positions.get(repo.id) ?? [0, 0, 0])),
    [repos, positions],
  );
  const shapes = useMemo(() => createShapes(quality), [quality]);
  const materials = useMemo(() => createPlanetMaterials(quality), [quality]);
  const driftAt = useMemo(() => createCloudDrift(), []);
  useEffect(() => () => Object.values(shapes).forEach((shape) => shape.dispose()), [shapes]);
  useEffect(() => () => materials.dispose(), [materials]);

  // This also runs while paused, because planets still ease when a setting changes.
  useFrame((_state, seconds) => {
    const galaxy = player.getGalaxy();
    const schedule = player.getSchedule();
    radii.update(galaxy.planets, schedule, seconds);
    materials.setDrift(driftAt(player.getPlayback().screenTime, schedule, seconds));
    for (const group of groups.current.values()) group.visible = false;
    for (const { repo, radius } of galaxy.planets) {
      const group = groups.current.get(repo.id);
      if (!group) continue;
      const shown = radii.get(repo.id) ?? radius;
      group.visible = true;
      group.scale.setScalar(shown);
      // The three layers share these values.
      const [surface] = group.children;
      if (surface) (surface.userData as PlanetValues).radius = shown;
    }
  });

  function select(event: ThreeEvent<MouseEvent>, repoId: string) {
    // Hidden planets still receive clicks, so let those through to what's behind.
    if (!groups.current.get(repoId)?.visible) return;
    event.stopPropagation();
    if (event.delta <= settings.camera.clickPixels) onSelect(repoId);
  }

  return planets.map(({ id, position, turn, values }) => (
    <group
      key={id}
      ref={(group) => {
        if (!group) return;
        groups.current.set(id, group);
        return () => {
          groups.current.delete(id);
        };
      }}
      position={position}
      quaternion={turn}
      visible={false}
    >
      <mesh
        geometry={shapes.surface}
        material={materials.surface}
        userData={values}
        onClick={(event) => select(event, id)}
      />
      <mesh geometry={shapes.clouds} material={materials.clouds} userData={values} scale={CLOUD_HEIGHT} />
      {/* Over the clouds, which are just as far away. */}
      <mesh geometry={shapes.air} material={materials.air} userData={values} scale={AIR_HEIGHT} renderOrder={1} />
    </group>
  ));
}

/** Everything about a planet that stays the same, and `values`, which its layers share. */
function createPlanet(repo: Repo, position: Vector) {
  const look = planetLook(repo);
  const axis = new Vector3(Math.cos(look.leanTowards), 0, Math.sin(look.leanTowards));
  const turn = new Quaternion().setFromAxisAngle(axis, look.lean);
  const localLight = new Vector3(...STAR)
    .sub(new Vector3(...position))
    .normalize()
    .applyQuaternion(turn.clone().invert());
  const values: PlanetValues = { ...look, radius: 1, localLight };
  return { id: repo.id, position, turn, values };
}

function createShapes(quality: Quality) {
  const [across, down] = quality === "high" ? [96, 64] : [48, 32];
  return {
    surface: new SphereGeometry(1, across, down),
    clouds: new SphereGeometry(1, across, down),
    air: new SphereGeometry(1, 48, 32),
  };
}
