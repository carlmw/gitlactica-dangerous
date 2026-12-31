import { AdditiveBlending, MeshBasicNodeMaterial, MeshStandardNodeMaterial, type Node } from "three/webgpu";
import {
  abs, cameraPosition, cross, dot, exp, float, Fn, length, Loop, max, mix, modelPosition, normalize,
  positionGeometry, positionWorld, pow, select, smoothstep, sqrt, transformNormalToView, uniform,
  userData, varying, vec3,
} from "three/tsl";
import type { Vector3 } from "three";
import type { Quality } from "../../quality";
import type { PlanetLook } from "../planetLook";
import { STAR } from "../starlight";
import { fbm2, fbm3, fbm5 } from "./noise";

type Float = Node<"float">;
type Vec3 = Node<"vec3">;

/** How far out the layers are, in planet radiuses. */
export const CLOUD_HEIGHT = 1.02;
export const AIR_HEIGHT = 1.12;

/**
 * Set as each mesh's `userData`, so that all the planets can share one set of
 * materials.
 */
export type PlanetValues = PlanetLook & {
  /** How large it is drawn at the moment. */
  radius: number;
  /** The direction of the star in the planet's own space. */
  localLight: Vector3;
};

type NamesOf<T> = { [Name in keyof PlanetValues]: PlanetValues[Name] extends T ? Name : never }[keyof PlanetValues];

const numberOf = (name: NamesOf<number>) => userData(name, "float") as unknown as Float;
const vectorOf = (name: "offset" | "localLight") => userData(name, "vec3") as unknown as Vec3;
const colourOf = (name: "sea" | "land" | "peak" | "air") => vec3(userData(name, "color") as unknown as Vec3);

export type PlanetMaterials = ReturnType<typeof createPlanetMaterials>;

/**
 * Everything is worked out on a sphere of radius 1, so a planet keeps the same
 * land, clouds and proportions while it grows and shrinks.
 */
export function createPlanetMaterials(quality: Quality) {
  const isHigh = quality === "high";
  const drift = uniform(0);
  const surface = createSurface(isHigh, drift);
  const clouds = createClouds(isHigh, drift);
  const air = createAir(isHigh ? 6 : 4);
  return {
    surface,
    clouds,
    air,
    /** Moves the clouds. See `createCloudDrift`. */
    setDrift(distance: number) {
      drift.value = distance;
    },
    dispose() {
      surface.dispose();
      clouds.dispose();
      air.dispose();
    },
  };
}

function cloudCover(point: Vec3, isHigh: boolean, drift: Float) {
  const p = point.mul(2.2).add(vectorOf("offset")).add(vec3(drift.mul(2), 0, drift)).toVar();
  const swirled = p.add(fbm2(p.mul(0.8)).mul(1.6));
  const amount = (isHigh ? fbm3(swirled) : fbm2(swirled)).add(numberOf("cloudiness"));
  return smoothstep(-0.02, 0.26, amount);
}

function createSurface(isHigh: boolean, drift: Float) {
  const heightAt = isHigh ? fbm5 : fbm3;
  const seaLevel = numberOf("seaLevel");
  const banding = numberOf("banding");

  // Colour, roughness and normal share these values. toVar keeps the noise
  // behind them from being worked out again for each.
  const unit = normalize(varying(positionGeometry)).toVar();
  const start = unit.mul(vec3(1.7, banding.mul(5).add(1.7), 1.7)).add(vectorOf("offset"));
  const warp = fbm2(start.mul(0.9)).mul(mix(1, 0.4, banding));
  const p = start.add(warp.mul(vec3(1.1, -0.9, 0.7))).toVar();
  const height = heightAt(p).toVar();
  const land = smoothstep(seaLevel.sub(0.01), seaLevel.add(0.02), height).toVar();

  const tangent = normalize(cross(unit, vec3(0, 1, 0.001))).toVar();
  const bitangent = cross(unit, tangent).toVar();
  const slopeX = heightAt(p.add(tangent.mul(0.012))).sub(height);
  const slopeY = heightAt(p.add(bitangent.mul(0.012))).sub(height);
  const slope = tangent.mul(slopeX).add(bitangent.mul(slopeY));
  const bumped = normalize(unit.sub(slope.mul(14).mul(land)));

  const landColour = colourOf("land");
  const dry = landColour.mul(vec3(1.4, 1.2, 0.85));
  const moisture = fbm2(p.mul(2.6).add(9.2));
  const lowland = mix(landColour, dry, smoothstep(-0.15, 0.2, moisture));
  const highland = mix(lowland, colourOf("peak"), smoothstep(0.12, 0.32, height.sub(seaLevel)));
  const ice = smoothstep(0.8, 0.92, abs(unit.y).add(height.mul(0.4)).add(numberOf("ice")));
  const ground = mix(highland, vec3(0.85, 0.9, 0.95), ice);
  const colour = mix(colourOf("sea"), ground, land);

  const material = new MeshStandardNodeMaterial({ metalness: 0 });
  // Clouds darken the ground on the side away from the star.
  const shade = isHigh ? cloudCover(unit.add(vectorOf("localLight").mul(0.03)), isHigh, drift).mul(0.55) : float(0);
  material.colorNode = colour.mul(shade.oneMinus());
  material.roughnessNode = mix(0.3, 0.92, land);
  material.normalNode = transformNormalToView(bumped);
  return material;
}

function createClouds(isHigh: boolean, drift: Float) {
  const material = new MeshStandardNodeMaterial({ metalness: 0, roughness: 1, transparent: true, depthWrite: false });
  material.opacityNode = cloudCover(normalize(varying(positionGeometry)), isHigh, drift).mul(0.9);
  return material;
}

/** Adds up the light scattered towards the camera at a few points through the air. */
function createAir(steps: number) {
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending });
  material.colorNode = Fn(() => {
    // Distances here are in planet radiuses.
    const light = normalize(vec3(...STAR).sub(modelPosition)).toVar();
    const origin = cameraPosition.sub(modelPosition).div(numberOf("radius")).toVar();
    const ray = normalize(positionWorld.sub(cameraPosition)).toVar();
    const b = dot(origin, ray).toVar();
    const c = dot(origin, origin).toVar();
    const outer = sqrt(max(b.mul(b).sub(c).add(AIR_HEIGHT * AIR_HEIGHT), 0)).toVar();
    const inner = b.mul(b).sub(c).add(1).toVar();
    const near = b.negate().sub(outer).toVar();
    const far = select(inner.greaterThan(0), b.negate().sub(sqrt(max(inner, 0))), b.negate().add(outer));
    const stride = far.sub(near).div(steps).toVar();
    const glow = float(0).toVar();
    Loop(steps, ({ i }) => {
      const at = origin.add(ray.mul(near.add(stride.mul(float(i).add(0.5))))).toVar();
      const height = length(at).toVar();
      const lit = smoothstep(-0.25, 0.4, dot(at.div(height), light));
      glow.addAssign(exp(height.oneMinus().mul(28)).mul(lit).mul(stride));
    });
    const forward = pow(max(dot(ray, light), 0), 4);
    return colourOf("air").mul(glow).mul(forward.mul(4).add(3));
  })();
  return material;
}
