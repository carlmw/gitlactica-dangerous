import { useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useLayoutEffect, useMemo, useRef } from "react";
import { type PerspectiveCamera, Vector3 } from "three";
import type { Vector } from "../galaxy/layout";
import type { Player } from "../player";
import { settings } from "../settings";
import type { Candidate } from "./chooseLabels";
import { isBehindPlanet } from "./isBehindPlanet";
import { createLabelLayer, type LabelLayer } from "./labelLayer";
import type { PlanetRadii } from "./planetRadii";
import type { ShipPose } from "./shipPoses";

type Props = {
  player: Player;
  /** Where the ships are drawn this frame, and how large the planets are. */
  posesRef: RefObject<Map<string, ShipPose>>;
  radii: PlanetRadii;
  /** The focused planet and followed ship, which come first for a label. */
  repoId: string | null;
  personId: string | null;
};

const { height, gap, shipGap, bottom } = settings.labels;

/** Works out where every label would go. The layer chooses which to show. */
export function Labels({ player, posesRef, radii, repoId, personId }: Props) {
  const canvas = useThree((state) => state.gl.domElement);
  const layer = useRef<LabelLayer>(null);
  const point = useMemo(() => new Vector3(), []);

  useLayoutEffect(() => {
    if (!canvas.parentElement) return;
    const created = createLabelLayer(canvas.parentElement);
    layer.current = created;
    return () => {
      created.remove();
      layer.current = null;
    };
  }, [canvas]);

  useFrame(({ camera, size }, seconds) => {
    const galaxy = player.getGalaxy();
    const planets = radii.drawn(galaxy.planets);
    camera.updateMatrixWorld();
    const eye = camera.position.toArray();
    /** How many pixels tall a unit is, one unit away. */
    const zoom = size.height / 2 / Math.tan(((camera as PerspectiveCamera).fov * Math.PI) / 360);
    const candidates: Candidate[] = [];

    function consider(kind: Candidate["kind"], ownId: string, name: string, position: Vector, radius = 0) {
      const isPicked = ownId === (kind === "planet" ? repoId : personId);
      const distance = camera.position.distanceTo(point.set(...position));
      point.project(camera);
      const isInView = Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1 && point.z < 1;
      if (!layer.current || !isInView) return;
      if (!isPicked && isBehindPlanet(position, eye, planets)) return;
      const x = ((point.x + 1) / 2) * size.width;
      let y = ((1 - point.y) / 2) * size.height;
      // Under a planet, and over a ship.
      y += kind === "planet" ? (radius * zoom) / distance + gap : -shipGap - height;
      // A focused planet can be big enough to push its label off the screen.
      if (isPicked) y = Math.min(y, size.height - bottom - height);
      // A repo and a person could have the same id.
      const id = `${kind} ${ownId}`;
      const width = layer.current.widthOf(id, kind, name);
      candidates.push({ id, kind, x, y, width, distance, isPicked });
    }

    for (const { repo, position, radius } of planets) {
      consider("planet", repo.id, repo.name, position, radius);
    }
    for (const { person } of galaxy.ships) {
      const pose = posesRef.current.get(person.id);
      if (pose) consider("ship", person.id, person.name, pose.position.toArray());
    }
    layer.current?.show(candidates, size, seconds);
  });

  return null;
}
