import {
  NeutralToneMapping, type Node, type PerspectiveCamera, RenderPipeline, type Scene, SRGBColorSpace,
  Vector2, WebGPURenderer,
} from "three/webgpu";
import { abs, exp, float, length, mix, pass, renderOutput, screenUV, smoothstep, uniform, vec2, vec3 } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import type { Quality } from "../../quality";
import { settings } from "../../settings";

type Float = Node<"float">;
type Vec2 = Node<"vec2">;

/** Uses WebGPU where the browser has it, and WebGL 2 where it doesn't. See docs/adr/0001-renderer.md. */
export async function createRenderer(canvas: HTMLCanvasElement) {
  const renderer = new WebGPURenderer({
    canvas,
    powerPreference: "high-performance",
    // The scene is antialiased before it reaches the canvas.
    antialias: false,
    alpha: false,
  });
  // Until this finishes, the backend may still change to WebGL 2.
  await renderer.init();
  // The scene says when a frame starts. See `draw`.
  renderer.frameAutoUpdate = false;
  return renderer;
}

export type Pipeline = ReturnType<typeof createPipeline>;

/** Draws frames with glow and a lens flare. */
export function createPipeline(renderer: WebGPURenderer, scene: Scene, camera: PerspectiveCamera, quality: Quality) {
  // WebGPU's compatibility mode can't antialias this kind of picture.
  const isLimited = "compatibilityMode" in renderer.backend && renderer.backend.compatibilityMode === true;
  const scenePass = pass(scene, camera, { samples: isLimited ? 0 : 4 });
  const picture = scenePass.getTextureNode("output");
  const { strength: glowStrength, spread, threshold } = settings.glow;
  const glow = quality === "high" ? bloom(picture, glowStrength, spread, threshold) : null;

  const starAt = uniform(new Vector2());
  const aspect = uniform(1);
  const strength = uniform(0);
  const flare = lensFlare(starAt, aspect).mul(strength);

  const lit = picture.rgb.add(flare);
  const pipeline = new RenderPipeline(renderer);
  // This keeps language colours true, where a filmic curve would shift them.
  pipeline.outputColorTransform = false;
  pipeline.outputNode = renderOutput(glow ? lit.add(glow.rgb) : lit, NeutralToneMapping, SRGBColorSpace, true);

  return {
    /** `star` is where it is on the screen, from 0 to 1 across and down. */
    setFlare(star: { x: number; y: number }, screenAspect: number, brightness: number) {
      starAt.value.set(star.x, star.y);
      aspect.value = screenAspect;
      strength.value = brightness * settings.star.flare;
    },
    draw() {
      renderer.updateFrame();
      pipeline.render();
      // Also a sign that there is something to see. The browser tests wait for it.
      renderer.domElement.dataset.backend ??= "isWebGPUBackend" in renderer.backend ? "WebGPU" : "WebGL 2";
    },
    dispose() {
      pipeline.dispose();
      glow?.dispose();
      scenePass.dispose();
    },
  };
}

/** A few soft discs in a line through the middle of the screen, and a thin streak. */
function lensFlare(starAt: Vec2, aspect: Float) {
  const scale = vec2(aspect, 1);
  const disc = (along: number, size: number, tint: [number, number, number]) => {
    const middle = mix(starAt, vec2(0.5, 0.5), along);
    const distance = length(screenUV.sub(middle).mul(scale));
    return vec3(...tint).mul(smoothstep(float(size * 0.55), float(size), distance).oneMinus());
  };
  const offset = abs(screenUV.sub(starAt).mul(scale));
  const streak = exp(offset.y.mul(-260)).mul(exp(offset.x.mul(-3.5)));
  return vec3(0.5, 0.7, 1)
    .mul(streak)
    .add(disc(0.55, 0.025, [0.5, 0.75, 1]))
    .add(disc(1.3, 0.05, [0.9, 0.55, 0.3]).mul(0.5))
    .add(disc(1.65, 0.09, [0.35, 0.7, 0.6]).mul(0.35))
    .add(disc(2.1, 0.035, [0.75, 0.5, 1]).mul(0.6));
}
