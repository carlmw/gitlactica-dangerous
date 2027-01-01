import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { Mesh } from "three";
import type { Quality } from "../quality";
import { settings } from "../settings";
import { createCoronaMaterial, createSkyMaterial, createStarMaterial } from "./look/skyMaterials";
import { STAR } from "./starlight";

const { radius, colour, light, fill, fillColour, coronaSize } = settings.star;
/** Inside the furthest distance that the camera draws. */
const SKY_RADIUS = 2000;

/** The star, which is the only strong light, and the background. Put this after the camera. */
export function Sky({ quality }: { quality: Quality }) {
  const background = useRef<Mesh>(null);
  const star = useMemo(() => createStarMaterial(), []);
  const corona = useMemo(() => createCoronaMaterial(), []);
  const sky = useMemo(() => createSkyMaterial(quality), [quality]);
  useEffect(() => () => star.dispose(), [star]);
  useEffect(() => () => corona.dispose(), [corona]);
  useEffect(() => () => sky.dispose(), [sky]);

  // It stays around the camera, so that it always looks endlessly far away.
  useFrame(({ camera }) => {
    background.current?.position.copy(camera.position);
  });

  return (
    <>
      {/* It doesn't fade with distance, so that every planet is lit as well as the others. */}
      <pointLight position={STAR} color={colour} intensity={light} decay={0} />
      <ambientLight color={fillColour} intensity={fill} />
      <mesh position={STAR} material={star}>
        <sphereGeometry args={[radius, 48, 32]} />
      </mesh>
      <sprite position={STAR} material={corona} scale={radius * 2 * coronaSize} />
      {/* After the other solid things, so that hidden sky costs nothing. */}
      <mesh ref={background} material={sky} renderOrder={1} frustumCulled={false}>
        <sphereGeometry args={[SKY_RADIUS, 32, 24]} />
      </mesh>
    </>
  );
}
