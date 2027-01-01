import { Vector3 } from "three";
import { type Effect, effectAt, type Flow, flows, progressAt } from "../galaxy/beams";
import type { Vector } from "../galaxy/layout";
import type { Ship } from "../galaxy/ships";
import { settings } from "../settings";
import type { ShipPose } from "./shipPoses";

const { gap, shipSpread, glowWidth, bomb, languages } = settings.beams;

/** Something that carries code in a straight line, and where to draw it. */
export type BeamLine = {
  /** A glow surrounds all the strands going one way. A strand is one language. */
  kind: "glow" | "strand" | "bomb";
  flow: Flow;
  /** Null for a glow, and for code grouped as other. */
  language: string | null;
  /** Code moves from `source` to `target`. One is the ship, the other the planet's surface. */
  source: Vector3;
  target: Vector3;
  width: number;
  /** Only strands have any. */
  particles: number;
  /** How far through its effect this is, from 0 to 1. */
  progress: number;
  /** Whether it may light up where it lands. */
  mayFlash: boolean;
};

/** A glow, the largest languages and the rest, each way. */
const LINES_PER_SHIP = flows.length * (languages + 2);

/**
 * Works out every line to draw at a moment. The result and its lines are reused
 * by the next call, and only the first `count` lines are in use.
 *
 * With `isCalm`, nothing flashes.
 */
export function createBeamLines(shipCount: number) {
  const lines = Array.from({ length: shipCount * LINES_PER_SHIP }, (): BeamLine => ({
    kind: "glow", flow: "added", language: null,
    source: new Vector3(), target: new Vector3(), width: 0, particles: 0, progress: 0, mayFlash: false,
  }));
  const result = { lines, count: 0 };
  const centre = new Vector3();
  const outwards = new Vector3();
  const side = new Vector3();

  return function update(
    ships: Ship[],
    poses: ReadonlyMap<string, ShipPose>,
    radii: { get(repoId: string): number | undefined },
    positions: ReadonlyMap<string, Vector>,
    time: number,
    isCalm = false,
  ) {
    result.count = 0;
    for (const { person, visit, mayFlash } of ships) {
      const effect = visit && effectAt(visit, time);
      if (!effect) continue;
      const pose = poses.get(person.id);
      const position = positions.get(visit.repoId);
      const radius = radii.get(visit.repoId);
      if (!pose || !position || radius === undefined) continue;
      centre.set(...position);
      outwards.subVectors(pose.position, centre).normalize();
      // Across the ship's path, so that added and removed code are apart from any view.
      side.set(0, 0, 1).applyQuaternion(pose.quaternion).cross(outwards);
      if (side.lengthSq() < 1e-6) side.set(0, 1, 0).applyQuaternion(pose.quaternion).cross(outwards);
      side.normalize();
      const firstLine = result.count;
      const progress = progressAt(effect, time);
      const isBothWays = widthOf(effect, "added") > 0 && widthOf(effect, "removed") > 0;
      for (const flow of flows) {
        const width = widthOf(effect, flow);
        if (width === 0) continue;
        const middle = isBothWays ? ((gap + width) / 2) * (flow === "added" ? 1 : -1) : 0;
        if (effect.kind === "bomb") {
          add("bomb", flow, effect[flow]?.language ?? null, width, 0, progress, middle, pose, radius);
          continue;
        }
        add("glow", flow, null, width + glowWidth, 0, progress, middle, pose, radius);
        let edge = middle - width / 2;
        for (const strand of effect[flow]) {
          const { language, particles } = strand;
          add("strand", flow, language, strand.width, particles, progress, edge + strand.width / 2, pose, radius);
          edge += strand.width;
        }
      }
      for (let i = firstLine; i < result.count; i++) (lines[i] as BeamLine).mayFlash = mayFlash && !isCalm;
    }
    return result;
  };

  /** `offset` is how far to one side it meets the planet. */
  function add(
    kind: BeamLine["kind"], flow: Flow, language: string | null, width: number, particles: number,
    progress: number, offset: number, { position }: ShipPose, radius: number,
  ) {
    const line = lines[result.count];
    if (!line) return;
    result.count++;
    line.kind = kind;
    line.flow = flow;
    line.language = language;
    line.width = width;
    line.particles = particles;
    line.progress = progress;
    const atShip = flow === "added" ? line.source : line.target;
    const atPlanet = flow === "added" ? line.target : line.source;
    atShip.copy(position).addScaledVector(side, offset * shipSpread);
    atPlanet
      .copy(centre)
      .addScaledVector(side, offset)
      .addScaledVector(outwards, Math.sqrt(Math.max(radius * radius - offset * offset, 0)));
  }
}

/** How much room everything going one way takes up. */
function widthOf(effect: Effect, flow: Flow) {
  if (effect.kind === "bomb") return effect[flow] ? bomb.radius * 2 : 0;
  let width = 0;
  for (const strand of effect[flow]) width += strand.width;
  return width;
}
