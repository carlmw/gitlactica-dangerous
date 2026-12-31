import type { Camera, Material, PerspectiveCamera, Scene } from "three";
import type { Mode } from "./options";
import type { Planet, World } from "./world";

/** What R3F passes when it asks for a renderer. */
export type CanvasProps = { canvas: EventTarget };

/** The parts that must be written separately for each renderer. */
export type Kit = {
  surface(planet: Planet): Material;
  clouds(planet: Planet): Material;
  atmosphere(planet: Planet): Material;
  beam: Material;
  particles: Material;
  sky: Material;
};

/** What is really drawing, as opposed to what was asked for. */
export type Backend = {
  name: "WebGPU" | "WebGL 2";
  detail: string;
  gpu: string;
  samples: number;
};

export type Engine = {
  renderer: { render(scene: Scene, camera: Camera): unknown };
  backend: Backend;
  createKit(world: World): Kit;
  /** Returns a function that draws one frame with glow and tone mapping. */
  createPipeline(scene: Scene, camera: PerspectiveCamera): () => void;
};

export const BLOOM = { strength: 0.55, radius: 0.5, threshold: 1 };
export const SAMPLES = 4;
export const CLOUD_HEIGHT = 1.015;
export const AIR_HEIGHT = 1.12;

/** Loads only the renderer that is needed. */
export async function createEngine(mode: Mode, props: CanvasProps): Promise<Engine> {
  if (mode === "webgl") {
    const { createWebGLEngine } = await import("./engine-webgl");
    return createWebGLEngine(props);
  }
  const { createWebGPUEngine } = await import("./engine-webgpu");
  return createWebGPUEngine(props, mode === "webgpu-webgl");
}

export function describeWebGL(gl: WebGL2RenderingContext) {
  // Firefox gives the name through RENDERER and is removing the extension.
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
}
