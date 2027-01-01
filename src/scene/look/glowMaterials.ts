import { AdditiveBlending, BackSide, FrontSide, MeshBasicNodeMaterial } from "three/webgpu";
import { abs, dot, mix, normalize, normalView, positionGeometry, positionViewDirection, pow, varying, vec3 } from "three/tsl";
import type { Quality } from "../../quality";
import { fbm3, noise3 } from "./noise";

// Each copy's colour multiplies these, and can be brighter than white. The
// soft ones add light to what is behind, so black is invisible and they glow on
// low quality too, where nothing else does.

/** Put soft things after planets' clouds and air, which would otherwise cover them. */
export const SOFT_ORDER = 2;

/** 1 where a surface faces the camera, and 0 at its outline. */
const facing = () => abs(dot(normalize(normalView), positionViewDirection));

/**
 * A glow `around` something solid is drawn behind it, so that it doesn't change the
 * colour of what it surrounds.
 */
type Place = "in front" | "around";

function createSoft(place: Place = "in front") {
  const side = place === "around" ? BackSide : FrontSide;
  return new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side });
}

/** For a tube along z from 0 to 1. It is brightest at 1, and `tail` is how bright it is at 0. */
export function createTrailMaterial(tail: number, place?: Place) {
  const material = createSoft(place);
  const along = varying(positionGeometry.z).clamp(0, 1);
  material.colorNode = vec3(mix(tail, 1, along.mul(along)).mul(pow(facing(), 1.5)));
  return material;
}

/** For a ball or a ring with a soft edge. */
export function createOrbMaterial(place?: Place) {
  const material = createSoft(place);
  material.colorNode = vec3(pow(facing(), 3));
  return material;
}

/** For things too small to have a soft edge. */
export function createSparkMaterial() {
  return createSoft();
}

/** For a ball of code about to burst: dark skin, with bright cracks. */
export function createBombMaterial(quality: Quality) {
  const material = new MeshBasicNodeMaterial();
  const point = normalize(varying(positionGeometry)).mul(3.2).toVar();
  const rough = quality === "high" ? fbm3(point) : noise3(point).mul(0.5);
  const cracks = pow(abs(rough).mul(3).clamp(0, 1).oneMinus(), 3);
  material.colorNode = vec3(mix(0.35, 2.6, cracks).add(pow(facing().oneMinus(), 2)));
  return material;
}
