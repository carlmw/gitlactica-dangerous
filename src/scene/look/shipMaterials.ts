import { MeshStandardNodeMaterial, type Node } from "three/webgpu";
import { attribute, float, floor, mix, positionGeometry, step, varying, vec3 } from "three/tsl";
import type { Quality } from "../../quality";
import { settings } from "../../settings";
import { finishes } from "../shipDesigns";
import { hash33 } from "./noise";

type Float = Node<"float">;
type Vec3 = Node<"vec3">;

const { panelsPerLength, lights, fill } = settings.ships;

/**
 * Colours a hull by the finish of each part. Each copy has its own colours, in
 * attributes called `hull`, `trim` and `engine`. Its instance colour is how much
 * starlight reaches it, which its own lights ignore.
 */
export function createHullMaterial(quality: Quality) {
  const finish = varying(attribute("finish", "float") as unknown as Float);
  const colourOf = (name: string) => varying(attribute(name, "vec3") as unknown as Vec3);
  const has = (name: keyof typeof finishes) =>
    step(finishes[name] - 0.5, finish).mul(step(finish, finishes[name] + 0.5));

  const painted = mix(colourOf("hull"), colourOf("trim"), has("painted"));
  // Faint panels, which are too small to see on low quality.
  const panel = quality === "high"
    ? hash33(floor(varying(positionGeometry).mul(panelsPerLength))).x.mul(0.22).add(0.84)
    : float(0.95);
  const colour = mix(painted.mul(panel), vec3(0.025, 0.03, 0.04), has("dark"));

  const material = new MeshStandardNodeMaterial({ metalness: 0.15 });
  material.colorNode = colour;
  material.roughnessNode = mix(0.5, 0.18, has("dark"));
  // A little of its own colour everywhere, so that a ship never quite disappears.
  material.emissiveNode = colourOf("engine").mul(has("lit")).mul(lights).add(colour.mul(fill));
  return material;
}
