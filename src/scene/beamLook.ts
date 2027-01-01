import {
  Color, CylinderGeometry, Group, LatheGeometry, Matrix4, MeshBasicMaterial, OctahedronGeometry, Quaternion,
  SphereGeometry, TorusGeometry, Vector2, Vector3,
} from "three";
import { bombMotionAt, flows, landingAt, particleAt, trailAt } from "../galaxy/beams";
import { GOLDEN_ANGLE } from "../galaxy/layout";
import { languageColour } from "../languages";
import type { Quality } from "../quality";
import { settings } from "../settings";
import type { BeamLine } from "./beamLines";
import { createInstancePool } from "./instancePool";
import {
  createBombMaterial, createOrbMaterial, createSparkMaterial, createTrailMaterial, SOFT_ORDER,
} from "./look/glowMaterials";

const look = settings.beams;
const FORWARDS = new Vector3(0, 0, 1);
const SIDEWAYS = new Vector3(0, 1, 0);

/**
 * Draws beam lines. This is only the look: `createBeamLines` decides what there is
 * to draw, so another look can replace this file.
 */
export function createBeamLook(shipCount: number, quality: Quality) {
  const perFlow = shipCount * flows.length;
  const strandCount = perFlow * (look.languages + 1);
  const particleCount = strandCount * look.maxParticles;
  const sparks = createSparkPaths(Math.round(look.bomb.sparks * settings.quality[quality].sparkShare));
  // Along z, from 0 to 1.
  const tube = (start = 0.5) =>
    new CylinderGeometry(0.5, start, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const solid = {
    strands: createInstancePool(tube(), new MeshBasicMaterial(), strandCount),
    particles: createInstancePool(createDrop(), new MeshBasicMaterial(), particleCount),
    bombs: createInstancePool(new SphereGeometry(0.5, 24, 16), createBombMaterial(quality), perFlow),
  };
  const soft = {
    glows: createInstancePool(tube(), createTrailMaterial(0.35, "around"), perFlow),
    // Pointed at the back, so direction shows even when paused.
    tails: createInstancePool(tube(0.02), createTrailMaterial(0), particleCount),
    halos: createInstancePool(new SphereGeometry(0.5, 20, 14), createOrbMaterial("around"), perFlow),
    landings: createInstancePool(new SphereGeometry(0.5, 20, 14), createOrbMaterial(), perFlow),
    rings: createInstancePool(new TorusGeometry(1, 0.06, 8, 48), createOrbMaterial(), perFlow),
    sparks: createInstancePool(new OctahedronGeometry(0.5), createSparkMaterial(), perFlow * sparks.length),
  };
  const pools = { ...solid, ...soft };
  for (const [name, { mesh }] of Object.entries(pools)) mesh.name = name;
  for (const { mesh } of Object.values(soft)) mesh.renderOrder = SOFT_ORDER;
  const all = Object.values(pools);
  const group = new Group().add(...all.map(({ mesh }) => mesh));

  const flowColours = { added: new Color(look.addedColour), removed: new Color(look.removedColour) };
  const codeColours = new Map<string | null, Color>();
  function colourOf(language: string | null) {
    let colour = codeColours.get(language);
    if (!colour) {
      colour = codeColour(language);
      codeColours.set(language, colour);
    }
    return colour;
  }

  // Reused for everything drawn.
  const matrix = new Matrix4();
  const place = new Vector3();
  const heading = new Vector3();
  const turn = new Quaternion();
  const rolled = new Quaternion();
  const size = new Vector3();
  const faded = new Color();
  const trail = { from: 0, to: 0 };
  const motion = { gather: 0, along: 0, size: 0, ring: 0, glow: 0 };

  function at({ source, target }: BeamLine, along: number, width: number, length = width) {
    place.lerpVectors(source, target, along);
    return matrix.compose(place, turn, size.set(width, width, length));
  }

  function drawBomb(line: BeamLine, distance: number) {
    const { gather, along, size: share, ring, glow } = bombMotionAt(line.progress, motion);
    const width = line.width * share;
    const colour = flowColours[line.flow];
    if (width > 0) {
      const start = Math.max(along - 0.5, 0);
      place.lerpVectors(line.source, line.target, along);
      rolled.setFromAxisAngle(SIDEWAYS, line.progress * look.bomb.roll).premultiply(turn);
      pools.bombs.add(matrix.compose(place, rolled, size.setScalar(width)), colourOf(line.language));
      pools.halos.add(at(line, along, width * look.bomb.haloSize), colour);
      if (along > start) pools.tails.add(at(line, start, width * look.bomb.trailWidth, (along - start) * distance), colour);
    }
    if (!line.mayFlash) return;
    if (ring > 0) {
      pools.rings.add(at(line, 1, ring * look.bomb.ringRadius), faded.copy(colour).multiplyScalar(glow * 1.5));
      // They fly back out from where it landed, quickly at first.
      drawSparks(line, 1, look.bomb.ringRadius * (1 - (1 - ring) ** 2), glow);
    } else if (gather < 1) {
      // They only get brighter, and end up inside the bomb, so that this isn't a flash.
      drawSparks(line, 0, look.bomb.gatherRadius * (1 - gather), gather);
    }
  }

  function drawSparks(line: BeamLine, along: number, reach: number, brightness: number) {
    if (brightness <= 0) return;
    faded.copy(colourOf(line.language)).multiplyScalar(brightness * 1.5);
    // Away from the planet, which is where added code is going and removed code comes from.
    const away = line.flow === "added" ? -1 : 1;
    for (const path of sparks) {
      place.copy(path).setZ(path.z * away).multiplyScalar(reach).applyQuaternion(turn).add(along === 1 ? line.target : line.source);
      pools.sparks.add(matrix.compose(place, turn, size.setScalar(look.bomb.sparkSize * (0.4 + 0.6 * brightness))), faded);
    }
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
          const colour = flowColours[line.flow];
          if (length > 0) pools.glows.add(at(line, from, line.width, length), faded.copy(colour).multiplyScalar(look.glowBrightness));
          const landing = landingAt(line.progress);
          if (landing > 0 && line.mayFlash) pools.landings.add(at(line, 1, line.width * look.landingSize), faded.copy(colour).multiplyScalar(landing));
          continue;
        }
        const colour = colourOf(line.language);
        const width = line.width * look.particleSize;
        const particleLength = width * look.particleLength;
        // Thinner and dimmer than its particles, so that they stand out as they move.
        if (length > 0) pools.strands.add(at(line, from, line.width * 0.4, length), faded.copy(colour).multiplyScalar(0.6));
        for (let index = 0; index < line.particles; index++) {
          const along = particleAt(line.progress, index, line.particles);
          if (along === null) continue;
          pools.particles.add(at(line, along, width), colour);
          // It grows from the source, so that it never starts behind it.
          const tail = Math.min(particleLength * look.tailLength, along * distance);
          if (tail > 0) pools.tails.add(at(line, along - tail / distance, width * 1.5, tail), faded.copy(colour).multiplyScalar(look.tailBrightness));
        }
      }
      for (const pool of all) pool.finish();
    },
    dispose() {
      for (const pool of all) pool.dispose();
    },
  };
}

/**
 * A language's own colour, made bright enough to be light. The hue stays the same,
 * and darker languages stay darker than others.
 */
export function codeColour(language: string | null) {
  const colour = new Color(languageColour(language));
  const brightest = Math.max(colour.r, colour.g, colour.b);
  const lifted = look.leastBrightness + (1 - look.leastBrightness) * brightest;
  return colour.multiplyScalar((lifted / brightest) * look.codeBrightness);
}

/** A drop that points the way it is going. It is 1 wide and `particleLength` long. */
function createDrop() {
  const outline = [[0, -0.5], [0.3, -0.25], [0.5, 0.1], [0.35, 0.32], [0, 0.5]] as const;
  return new LatheGeometry(outline.map(([x, y]) => new Vector2(x, y * look.particleLength)), 6).rotateX(Math.PI / 2);
}

/** Where each of a bomb's sparks goes, all on one side, where z is above 0. */
function createSparkPaths(count: number) {
  return Array.from({ length: count }, (_, i) => {
    const back = (i + 0.5) / count;
    const out = Math.sqrt(1 - back * back);
    const angle = i * GOLDEN_ANGLE;
    // Some go further than others, in no clear order.
    const reach = 0.5 + 0.5 * ((i * 0.618) % 1);
    return new Vector3(Math.cos(angle) * out, Math.sin(angle) * out, back).multiplyScalar(reach);
  });
}
