import {
  Color, CylinderGeometry, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4,
  OctahedronGeometry, SphereGeometry, TorusGeometry, Vector3,
} from "three";
import { GOLDEN_ANGLE } from "../galaxy/layout";
import type { Ship } from "../galaxy/ships";
import type { Person } from "../history/types";
import type { Quality } from "../quality";
import { settings } from "../settings";
import { enginesOf, sparkAt } from "./engines";
import { createInstancePool } from "./instancePool";
import { createOrbMaterial, createSparkMaterial, createTrailMaterial, SOFT_ORDER } from "./look/glowMaterials";
import { createHullMaterial } from "./look/shipMaterials";
import { type ShipColours, shipColours } from "./shipColours";
import { createShipDesigns, type Engine, type ShipDesign } from "./shipDesigns";
import { type ShipPose, stretchOf } from "./shipPoses";

const { length } = settings.ships;
const look = settings.engines;
const HIDDEN = new Matrix4().makeScale(0, 0, 0);

type Kind = Person["kind"];

/**
 * Draws ships, their engines and their jumps. This is only the look: it is told
 * where each ship is. To change just the model, give it other `designs`.
 */
export function createShipLook(
  people: Person[],
  quality: Quality,
  designs: Record<Kind, ShipDesign> = createShipDesigns(),
) {
  const sparksEach = Math.max(Math.round(look.sparks * settings.quality[quality].sparkShare), 1);
  const engineCount = people.reduce((sum, { kind }) => sum + designs[kind].engines.length, 0);
  const hullMaterial = createHullMaterial(quality);

  const hulls = (["human", "bot"] as const).flatMap((kind) => {
    const owners = people.filter((person) => person.kind === kind);
    return owners.length > 0 ? [createHulls(owners, designs[kind], hullMaterial)] : [];
  });
  /** Each person keeps the same place in the mesh for their kind. */
  const places = new Map(
    hulls.flatMap(({ mesh, owners, design }) =>
      owners.map(({ person, colours }, index) => [person.id, { mesh, index, design, colours }] as const)),
  );

  // Along z from 0 to 1, pointed at 0.
  const plume = new CylinderGeometry(0.5, 0.06, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const pools = {
    plumes: createInstancePool(plume, createTrailMaterial(0), engineCount),
    streaks: createInstancePool(new SphereGeometry(0.5, 12, 16), createOrbMaterial(), people.length),
    glows: createInstancePool(new SphereGeometry(0.5, 12, 8), createOrbMaterial(), engineCount + people.length),
    sparks: createInstancePool(new OctahedronGeometry(0.5), createSparkMaterial(), engineCount * sparksEach),
    rings: createInstancePool(new TorusGeometry(1, 0.05, 6, 32), createOrbMaterial(), people.length),
  };
  const all = Object.values(pools);
  for (const [name, { mesh }] of Object.entries(pools)) {
    mesh.name = name;
    mesh.renderOrder = SOFT_ORDER;
  }
  const group = new Group().add(...hulls.map(({ mesh }) => mesh), ...all.map(({ mesh }) => mesh));

  // Reused for everything drawn.
  const matrix = new Matrix4();
  const place = new Vector3();
  const [side, top, nose] = [new Vector3(), new Vector3(), new Vector3()];
  let stretch = 1;
  const light = new Color();
  const colour = new Color();

  /** Turns what follows to match a ship. This is done once, because each has many sparks. */
  function face({ position, quaternion }: ShipPose, stretched: number) {
    place.copy(position);
    stretch = stretched;
    matrix.makeRotationFromQuaternion(quaternion).extractBasis(side, top, nose);
  }

  /**
   * Something at a point on the ship, in ship lengths. A jump stretches where it
   * is, but not its size.
   */
  function at(x: number, y: number, z: number, width: number, long: number) {
    const [across, along] = [width * length, long * length];
    const [right, up, forwards] = [x * length, y * length, z * stretch * length];
    return matrix.set(
      side.x * across, top.x * across, nose.x * along, place.x + side.x * right + top.x * up + nose.x * forwards,
      side.y * across, top.y * across, nose.y * along, place.y + side.y * right + top.y * up + nose.y * forwards,
      side.z * across, top.z * across, nose.z * along, place.z + side.z * right + top.z * up + nose.z * forwards,
      0, 0, 0, 1,
    );
  }

  function drawEngine({ at: [x, y, z], radius }: Engine, thrust: number, engine: Color, time: number) {
    const width = radius * 2;
    const plumeLength = look.plumeLength * thrust;
    // Its pointed end is behind, so it starts there and ends at the engine.
    const behind = z - plumeLength / stretch;
    pools.plumes.add(at(x, y, behind, width, plumeLength), colour.copy(engine).multiplyScalar(0.6 + 1.6 * thrust));
    pools.glows.add(
      at(x, y, z, width * look.glowSize, width * look.glowSize),
      colour.copy(engine).multiplyScalar(0.3 + 0.7 * thrust),
    );
    for (let index = 0; index < sparksEach; index++) {
      const drift = sparkAt(time, index, sparksEach);
      // Spread round the engine like seeds in a sunflower, and outwards as they drift.
      const angle = index * GOLDEN_ANGLE;
      const out = radius * (0.3 + 0.9 * drift) * Math.sqrt((index + 0.5) / sparksEach);
      const back = z - (drift * plumeLength * look.sparkReach) / stretch;
      const spark = look.sparkSize * (1 - drift);
      pools.sparks.add(
        at(x + Math.cos(angle) * out, y + Math.sin(angle) * out, back, spark, spark * 2.5),
        colour.copy(engine).multiplyScalar(2 * thrust * (1 - drift)),
      );
    }
  }

  return {
    group,
    /**
     * `lightAt` gives the share of the star that can be seen from a point. With
     * `isCalm`, jumps have no flashes and no streak.
     */
    draw(
      ships: Ship[], poses: ReadonlyMap<string, ShipPose>, lightAt: (place: Vector3) => number, time: number,
      isCalm = false,
    ) {
      for (const pool of all) pool.clear();
      for (const { mesh } of hulls) for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, HIDDEN);
      for (const ship of ships) {
        const shown = places.get(ship.person.id);
        const pose = poses.get(ship.person.id);
        if (!shown || !pose) continue;
        const { mesh, index, design, colours: { engine } } = shown;
        face(pose, stretchOf(ship));
        const { thrust, flash, streak } = enginesOf(ship);
        mesh.setMatrixAt(index, at(0, 0, 0, 1, stretch));
        mesh.setColorAt(index, light.setScalar(lightAt(pose.position)));
        for (const each of design.engines) drawEngine(each, thrust, engine, time + index * 0.37);
        if (streak > 0 && !isCalm) {
          // From its nose to far behind.
          const long = stretch + look.streakLength * streak;
          pools.streaks.add(
            at(0, 0, (1 - long / stretch) / 2, look.streakWidth, long), colour.copy(engine).multiplyScalar(streak),
          );
        }
        if (flash > 0 && ship.mayFlash && !isCalm) {
          pools.glows.add(at(0, 0, 0, look.flashSize * flash, look.flashSize * flash), colour.copy(engine).multiplyScalar(flash));
          // It closes in as the flash rises, and spreads as it fades.
          const spread = look.flashSize * (1 - 0.6 * flash);
          pools.rings.add(at(0, 0, 0, spread, spread), colour.copy(engine).multiplyScalar(flash * flash));
        }
      }
      for (const { mesh } of hulls) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      for (const pool of all) pool.finish();
    },
    dispose() {
      for (const pool of all) pool.dispose();
      for (const { mesh } of hulls) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
      hullMaterial.dispose();
    },
  };
}

/** Everybody's ships of one design, in one draw call. */
function createHulls(people: Person[], design: ShipDesign, material: ReturnType<typeof createHullMaterial>) {
  const owners = people.map((person) => ({ person, colours: shipColours(person) }));
  // A copy, so that the design can be used again.
  const geometry = design.hull.clone();
  for (const part of ["hull", "trim", "engine"] satisfies (keyof ShipColours)[]) {
    // Not plain arrays: mixing the two makes copying colours several times slower in every later frame.
    const values = new Float32Array(owners.length * 3);
    owners.forEach(({ colours }, index) => colours[part].toArray(values, index * 3));
    geometry.setAttribute(part, new InstancedBufferAttribute(values, 3));
  }
  const mesh = new InstancedMesh(geometry, material, people.length);
  mesh.name = "hulls";
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  // The shader is built once, so colours have to exist from the start.
  people.forEach((_, index) => mesh.setColorAt(index, new Color(1, 1, 1)));
  mesh.instanceColor?.setUsage(DynamicDrawUsage);
  mesh.frustumCulled = false;
  return { mesh, owners, design };
}
