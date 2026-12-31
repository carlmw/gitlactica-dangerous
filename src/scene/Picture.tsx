import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import type { PerspectiveCamera } from "three";
import type { WebGPURenderer } from "three/webgpu";
import type { Player } from "../player";
import { createFrameCheck, type Quality } from "../quality";
import { createPipeline } from "./look/renderer";
import type { PlanetRadii } from "./planetRadii";
import { starOnScreen } from "./starOnScreen";

type Props = {
  player: Player;
  radii: PlanetRadii;
  quality: Quality;
  /** Called when frames take too long. It may be called more than once. */
  onSlow: () => void;
};

/** Draws each frame, after everything has moved to its place. */
export function Picture({ player, radii, quality, onSlow }: Props) {
  // `Scene` creates it, but React Three Fiber's types expect a WebGLRenderer.
  const renderer = useThree((state) => state.gl) as unknown as WebGPURenderer;
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  // A change of quality prepares new shaders, so it gets a new check too.
  const { pipeline, isTooSlow } = useMemo(
    () => ({ pipeline: createPipeline(renderer, scene, camera, quality), isTooSlow: createFrameCheck() }),
    [renderer, scene, camera, quality],
  );
  useEffect(() => () => pipeline.dispose(), [pipeline]);

  // A number above 0 stops React Three Fiber drawing the scene itself.
  useFrame(({ size }, seconds) => {
    camera.updateMatrixWorld();
    const star = starOnScreen(camera, radii.drawn(player.getGalaxy().planets));
    pipeline.setFlare(star, size.width / size.height, star.brightness);
    pipeline.draw();
    if (isTooSlow(seconds)) onSlow();
  }, 1);

  return null;
}
