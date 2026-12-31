import { AdditiveBlending, BackSide, Color, MeshBasicNodeMaterial, SpriteNodeMaterial } from "three/webgpu";
import {
  exp, floor, Fn, fract, length, mix, normalize, positionGeometry, smoothstep, step, uv, varying, vec3,
} from "three/tsl";
import type { Quality } from "../../quality";
import { settings } from "../../settings";
import { fbm2, fbm3, hash33 } from "./noise";

const { colour, glow, corona } = settings.star;
const starColour = () => {
  const { r, g, b } = new Color(colour);
  return vec3(r, g, b);
};

/** The star's surface, far brighter than white so that it glows. */
export function createStarMaterial() {
  const material = new MeshBasicNodeMaterial();
  const grain = fbm3(normalize(varying(positionGeometry)).mul(6));
  material.colorNode = starColour().mul(grain.add(1)).mul(glow);
  return material;
}

/** The light around the star, on a square that always faces the camera. */
export function createCoronaMaterial() {
  const material = new SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending });
  const out = length(uv().sub(0.5)).mul(2);
  const edge = out.oneMinus().clamp(0, 1);
  material.colorNode = starColour().mul(exp(out.mul(-5))).mul(edge.mul(edge)).mul(corona * glow);
  return material;
}

/** Distant stars, and faint clouds of gas. */
export function createSkyMaterial(quality: Quality) {
  const material = new MeshBasicNodeMaterial({ side: BackSide, depthWrite: false });
  material.colorNode = Fn(() => {
    const ray = normalize(varying(positionGeometry)).toVar();
    const cell = ray.mul(170).toVar();
    const random = hash33(floor(cell)).toVar();
    const spot = smoothstep(0, 0.35, length(fract(cell).sub(0.5))).oneMinus();
    const star = step(0.985, random.x).mul(spot).mul(random.y.mul(3).add(0.4));
    const warmth = mix(vec3(1, 0.85, 0.7), vec3(0.75, 0.87, 1), random.z);
    const at = ray.mul(2.4).add(3.7);
    const gas = smoothstep(0, 0.45, quality === "high" ? fbm3(at) : fbm2(at)).toVar();
    const gasColour = mix(vec3(0.03, 0.05, 0.12), vec3(0.12, 0.04, 0.09), gas.mul(0.7));
    return gasColour.mul(gas).mul(0.35).add(warmth.mul(star));
  })();
  return material;
}
