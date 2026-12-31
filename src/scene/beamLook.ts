import {
  AdditiveBlending, Color, ConeGeometry, CylinderGeometry, Group, Matrix4, MeshBasicMaterial,
  Quaternion, SphereGeometry, TorusGeometry, Vector3,
} from "three";
import { bombMotionAt, flows, particleAt, trailAt } from "../galaxy/beams";
import { languageColour } from "../languages";
import { settings } from "../settings";
import type { BeamLine } from "./beamLines";
import { createInstancePool } from "./instancePool";

const look = settings.beams;
const FORWARDS = new Vector3(0, 0, 1);

/**
 * Draws beam lines with plain shapes. This is only the look: `createBeamLines`
 * decides what there is to draw, so another look can replace this file.
 */
export function createBeamLook(shipCount: number) {
  const plain = { toneMapped: false };
  const glowing = { ...plain, transparent: true, opacity: look.glowOpacity, depthWrite: false };
  const perFlow = shipCount * flows.length;
  const strandCount = perFlow * (look.languages + 1);
  // Along z, from 0 to 1.
  const tube = () => new CylinderGeometry(0.5, 0.5, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const pools = {
    strands: createInstancePool(tube(), new MeshBasicMaterial(plain), strandCount),
    // A dart that points the way it is going, so direction shows even when paused.
    particles: createInstancePool(
      new ConeGeometry(0.5, look.particleLength, 6).rotateX(Math.PI / 2),
      new MeshBasicMaterial(plain),
      strandCount * look.maxParticles,
    ),
    glows: createInstancePool(tube(), new MeshBasicMaterial(glowing), perFlow),
    bombs: createInstancePool(new SphereGeometry(0.5, 20, 14), new MeshBasicMaterial(plain), perFlow),
    halos: createInstancePool(new SphereGeometry(0.8, 20, 14), new MeshBasicMaterial(glowing), perFlow),
    // Fading to black is fading away, because its colour is added to what's behind.
    rings: createInstancePool(
      new TorusGeometry(1, 0.05, 6, 48),
      new MeshBasicMaterial({ ...plain, transparent: true, blending: AdditiveBlending, depthWrite: false }),
      perFlow,
    ),
  };
  const all = Object.values(pools);
  const group = new Group().add(...all.map(({ mesh }) => mesh));

  const flowColours = { added: new Color(look.addedColour), removed: new Color(look.removedColour) };
  const languageColours = new Map<string | null, Color>();
  function colourOf(language: string | null) {
    let colour = languageColours.get(language);
    if (!colour) {
      colour = new Color(languageColour(language));
      languageColours.set(language, colour);
    }
    return colour;
  }

  // Reused for everything drawn.
  const matrix = new Matrix4();
  const place = new Vector3();
  const heading = new Vector3();
  const turn = new Quaternion();
  const size = new Vector3();
  const faded = new Color();
  const trail = { from: 0, to: 0 };
  const motion = { along: 0, size: 0, ring: 0, glow: 0 };

  function at({ source, target }: BeamLine, along: number, width: number, length = width) {
    place.lerpVectors(source, target, along);
    return matrix.compose(place, turn, size.set(width, width, length));
  }

  function drawBomb(line: BeamLine, distance: number) {
    const { along, size: share, ring, glow } = bombMotionAt(line.progress, motion);
    const width = line.width * share;
    const colour = flowColours[line.flow];
    if (width > 0) {
      const start = Math.max(along - 0.5, 0);
      pools.bombs.add(at(line, along, width), colourOf(line.language));
      pools.halos.add(at(line, along, width), colour);
      if (along > start) pools.glows.add(at(line, start, width * look.bomb.trailWidth, (along - start) * distance), colour);
    }
    if (ring > 0) pools.rings.add(at(line, 1, ring * look.bomb.ringRadius), faded.copy(colour).multiplyScalar(glow));
  }

  return {
    group,
    draw(lines: BeamLine[], count: number) {
      for (const pool of all) pool.clear();
      for (let i = 0; i < count; i++) {
        const line = lines[i] as BeamLine;
        heading.subVectors(line.target, line.source);
        const distance = heading.length();
        turn.setFromUnitVectors(FORWARDS, heading.divideScalar(distance || 1));
        if (line.kind === "bomb") {
          drawBomb(line, distance);
          continue;
        }
        const { from, to } = trailAt(line.progress, trail);
        const length = (to - from) * distance;
        if (line.kind === "glow") {
          if (length > 0) pools.glows.add(at(line, from, line.width, length), flowColours[line.flow]);
          continue;
        }
        const colour = colourOf(line.language);
        // Thinner than its particles, so that they stand out as they move.
        if (length > 0) pools.strands.add(at(line, from, line.width * 0.5, length), colour);
        for (let index = 0; index < line.particles; index++) {
          const along = particleAt(line.progress, index, line.particles);
          if (along !== null) pools.particles.add(at(line, along, line.width * look.particleSize), colour);
        }
      }
      for (const pool of all) pool.finish();
    },
    dispose() {
      for (const pool of all) pool.dispose();
    },
  };
}
