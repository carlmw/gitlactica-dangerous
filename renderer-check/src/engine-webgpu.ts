// WebGPURenderer with TSL, for both WebGPU and forced WebGL 2. engine-webgl.ts
// has the same shaders in GLSL, in the same order. Change both together.
import {
  AdditiveBlending,
  BackSide,
  DoubleSide,
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  type Node,
  type PerspectiveCamera,
  RenderPipeline,
  type Scene,
  type WebGPUBackend,
  WebGPURenderer,
} from "three/webgpu";
import {
  abs,
  attribute,
  cameraPosition,
  cameraProjectionMatrix,
  cameraViewMatrix,
  cos,
  cross,
  distance,
  dot,
  exp,
  float,
  floor,
  Fn,
  fract,
  instanceIndex,
  int,
  length,
  Loop,
  max,
  mix,
  modelPosition,
  normalize,
  pass,
  positionGeometry,
  positionWorld,
  pow,
  select,
  sin,
  smoothstep,
  sqrt,
  step,
  transformNormalToView,
  uniform,
  uniformArray,
  userData,
  uv,
  varying,
  vec3,
  vec4,
} from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import {
  AIR_HEIGHT,
  type Backend,
  BLOOM,
  type CanvasProps,
  describeWebGL,
  type Engine,
  type Kit,
  SAMPLES,
} from "./kit";
import { LIGHT, type World } from "./world";

type Float = Node<"float">;
type Vec3 = Node<"vec3">;

// Giving Fn a layout makes a real shader function, called rather than inlined.
const hash33 = Fn(
  ([p]: [Vec3]) => {
    const q = fract(p.mul(vec3(0.1031, 0.103, 0.0973))).toVar();
    q.addAssign(dot(q, q.yxz.add(33.33)));
    return fract(q.xxy.add(q.yxx).mul(q.zyx));
  },
  { p: "vec3", return: "vec3" },
);

const corner = Fn(
  ([cell, local, c]: [Vec3, Vec3, Vec3]) =>
    dot(hash33(cell.add(c)).mul(2).sub(1), local.sub(c)),
  { cell: "vec3", local: "vec3", c: "vec3", return: "float" },
);

const noise3 = Fn(
  ([p]: [Vec3]) => {
    const cell = floor(p).toVar();
    const f = fract(p).toVar();
    const u = f.mul(f).mul(f).mul(f.mul(f.mul(6).sub(15)).add(10)).toVar();
    const at = (x: number, y: number, z: number) => corner(cell, f, vec3(x, y, z));
    const x00 = mix(at(0, 0, 0), at(1, 0, 0), u.x);
    const x10 = mix(at(0, 1, 0), at(1, 1, 0), u.x);
    const x01 = mix(at(0, 0, 1), at(1, 0, 1), u.x);
    const x11 = mix(at(0, 1, 1), at(1, 1, 1), u.x);
    return mix(mix(x00, x10, u.y), mix(x01, x11, u.y), u.z);
  },
  { p: "vec3", return: "float" },
);

const fbm2 = Fn(
  ([p]: [Vec3]) => noise3(p).mul(0.5).add(noise3(p.mul(2.03).add(17.1)).mul(0.25)),
  { p: "vec3", return: "float" },
);

const fbm3 = Fn(
  ([p]: [Vec3]) => fbm2(p).add(noise3(p.mul(4.12).add(31.7)).mul(0.125)),
  { p: "vec3", return: "float" },
);

const fbm5 = Fn(
  ([p]: [Vec3]) =>
    fbm3(p)
      .add(noise3(p.mul(8.36).add(5.3)).mul(0.0625))
      .add(noise3(p.mul(16.9).add(11.9)).mul(0.03125)),
  { p: "vec3", return: "float" },
);

const cloudCover = Fn(
  ([p, offset, time]: [Vec3, Vec3, Float]) => {
    const q = p.mul(2.2).add(offset).add(vec3(time.mul(0.02), 0, time.mul(0.01))).toVar();
    const swirl = fbm2(q.mul(0.8));
    return smoothstep(-0.06, 0.24, fbm3(q.add(swirl.mul(1.6))));
  },
  { p: "vec3", offset: "vec3", time: "float", return: "float" },
);

// Read from each mesh's userData, so all the planets can share one material.
const planetValue = <T extends "float" | "vec3">(name: string, type: T) =>
  userData(name, type) as unknown as Node<T>;
const planetColor = (name: string) => vec3(userData(name, "color") as unknown as Vec3);

function createSurface(time: Float) {
  const offset = planetValue("offset", "vec3");
  const seaLevel = planetValue("seaLevel", "float");

  // Colour, roughness and normal share these values. toVar keeps the noise
  // behind them from being worked out again for each.
  const unit = normalize(varying(positionGeometry)).toVar();
  const start = unit.mul(1.7).add(offset);
  const p = start.add(fbm2(start.mul(0.9)).mul(vec3(1.1, -0.9, 0.7))).toVar();
  const height = fbm5(p).toVar();
  const land = smoothstep(seaLevel.sub(0.01), seaLevel.add(0.02), height).toVar();

  const tangent = normalize(cross(unit, vec3(0, 1, 0.001))).toVar();
  const bitangent = cross(unit, tangent).toVar();
  const slopeX = fbm5(p.add(tangent.mul(0.012))).sub(height);
  const slopeY = fbm5(p.add(bitangent.mul(0.012))).sub(height);
  const slope = tangent.mul(slopeX).add(bitangent.mul(slopeY));
  const bumped = normalize(unit.sub(slope.mul(14).mul(land)));

  const moisture = fbm2(p.mul(2.6).add(9.2));
  const landColor = planetColor("land");
  const dry = landColor.mul(vec3(1.5, 1.25, 0.8));
  const lowland = mix(landColor, dry, smoothstep(-0.15, 0.2, moisture));
  const peaks = smoothstep(0.12, 0.32, height.sub(seaLevel));
  const highland = mix(lowland, planetColor("peak"), peaks);
  const ice = smoothstep(0.78, 0.9, abs(unit.y).add(height.mul(0.4)));
  const ground = mix(highland, vec3(0.85, 0.9, 0.95), ice);
  const surface = mix(planetColor("sea"), ground, land);

  const above = unit.add(planetValue("localLight", "vec3").mul(0.03));
  const shade = cloudCover(above, offset, time);

  const material = new MeshStandardNodeMaterial({ metalness: 0 });
  material.colorNode = surface.mul(shade.mul(0.55).oneMinus());
  material.roughnessNode = mix(0.3, 0.92, land);
  material.normalNode = transformNormalToView(bumped);
  return material;
}

function createClouds(time: Float) {
  const material = new MeshStandardNodeMaterial({
    metalness: 0,
    roughness: 1,
    transparent: true,
    depthWrite: false,
  });
  const unit = normalize(varying(positionGeometry));
  material.opacityNode = cloudCover(unit, planetValue("offset", "vec3"), time).mul(0.92);
  return material;
}

const glowing = { transparent: true, depthWrite: false, blending: AdditiveBlending };

function createAtmosphere() {
  const light = uniform(LIGHT);
  const material = new MeshBasicNodeMaterial(glowing);
  material.colorNode = Fn(() => {
    // Distances here are in planet radiuses.
    const origin = cameraPosition
      .sub(modelPosition)
      .div(planetValue("radius", "float"))
      .toVar();
    const ray = normalize(positionWorld.sub(cameraPosition)).toVar();
    const b = dot(origin, ray).toVar();
    const c = dot(origin, origin).toVar();
    const outer = sqrt(max(b.mul(b).sub(c).add(AIR_HEIGHT * AIR_HEIGHT), 0)).toVar();
    const inner = b.mul(b).sub(c).add(1).toVar();
    const near = b.negate().sub(outer).toVar();
    const far = select(
      inner.greaterThan(0),
      b.negate().sub(sqrt(max(inner, 0))),
      b.negate().add(outer),
    );
    const stride = far.sub(near).div(6).toVar();
    const glow = float(0).toVar();
    Loop(6, ({ i }) => {
      const at = origin.add(ray.mul(near.add(stride.mul(float(i).add(0.5))))).toVar();
      const height = length(at).toVar();
      const lit = smoothstep(-0.25, 0.4, dot(at.div(height), light));
      glow.addAssign(exp(height.oneMinus().mul(28)).mul(lit).mul(stride));
    });
    const forward = pow(max(dot(ray, light), 0), 4);
    const air = planetColor("air");
    return air.mul(glow).mul(forward.mul(5).add(3.2));
  })();
  return material;
}

/** The ends and colours of the beams, shared by the beams and their particles. */
function createBeamValues(world: World) {
  return {
    starts: uniformArray(world.beamStarts, "vec3" as const),
    ends: uniformArray(world.beamEnds, "vec3" as const),
    colors: uniformArray(world.beamColors, "vec3" as const),
  };
}

type BeamValues = ReturnType<typeof createBeamValues>;

const wayOf = (beam: Node<"int">) => select(beam.mod(int(2)).equal(int(0)), 1, -1);

function createBeam(values: BeamValues, time: Float) {
  const beam = int(instanceIndex);
  const start = values.starts.element(beam);
  const end = values.ends.element(beam);
  const centre = mix(start, end, uv().x);
  const side = normalize(cross(end.sub(start), cameraPosition.sub(centre)));
  const world = centre.add(side.mul(uv().y.sub(0.5)).mul(0.5));
  const span = varying(distance(start, end));
  const way = varying(float(wayOf(beam)));
  const color = varying(values.colors.element(beam));

  const material = new MeshBasicNodeMaterial({
    ...glowing,
    side: DoubleSide,
    forceSinglePass: true,
  });
  material.vertexNode = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(world, 1));
  material.colorNode = Fn(() => {
    const across = abs(uv().y.sub(0.5)).mul(2).toVar();
    const core = exp(across.mul(across).mul(-60)).toVar();
    const halo = exp(across.mul(across).mul(-9)).mul(across.oneMinus());
    const phase = uv().x.mul(span).mul(5).sub(time.mul(way).mul(14));
    const wave = sin(phase).mul(0.5).add(0.5);
    const pulse = pow(wave, 4).mul(1.4).add(0.35).toVar();
    return color.mul(core.mul(5).add(halo.mul(0.9))).mul(pulse).add(core.mul(pulse));
  })();
  return material;
}

function createParticles(values: BeamValues, time: Float) {
  const seed = attribute("aSeed", "vec4") as unknown as Node<"vec4">;
  const beam = int((attribute("aBeam", "float") as unknown as Float).add(0.5));
  const start = values.starts.element(beam);
  const end = values.ends.element(beam);
  const speed = seed.w.mul(0.3).add(0.35);
  const along = fract(seed.x.add(time.mul(wayOf(beam)).mul(speed)));
  const ahead = normalize(end.sub(start));
  const side = normalize(cross(ahead, vec3(0.13, 1, 0.07)));
  const up = cross(ahead, side);
  const angle = seed.y.mul(6.2831853).add(time.mul(1.5));
  const spread = seed.z.mul(0.3).add(0.06);
  const around = side.mul(cos(angle)).add(up.mul(sin(angle))).mul(spread);
  const world = mix(start, end, along).add(around);
  const size = seed.w.mul(0.05).add(0.03);
  const view = cameraViewMatrix
    .mul(vec4(world, 1))
    .add(vec4(uv().sub(0.5).mul(size), 0, 0));
  const color = varying(values.colors.element(beam).mul(seed.w.mul(4).add(2)));

  const material = new MeshBasicNodeMaterial(glowing);
  material.vertexNode = cameraProjectionMatrix.mul(view);
  material.colorNode = color.mul(
    smoothstep(0, 0.5, length(uv().sub(0.5))).oneMinus(),
  );
  return material;
}

function createSky() {
  const material = new MeshBasicNodeMaterial({ side: BackSide, depthWrite: false });
  material.colorNode = Fn(() => {
    const ray = normalize(varying(positionGeometry)).toVar();
    const random = hash33(floor(ray.mul(170))).toVar();
    const spot = smoothstep(0, 0.35, length(fract(ray.mul(170)).sub(0.5))).oneMinus();
    const star = step(0.985, random.x).mul(spot).mul(random.y.mul(3).add(0.4));
    const cloud = smoothstep(0, 0.45, fbm3(ray.mul(2.4).add(3.7))).toVar();
    const color = mix(
      vec3(0.03, 0.05, 0.12),
      vec3(0.12, 0.04, 0.09),
      random.z.mul(0.1).add(cloud.mul(0.6)),
    );
    return color.mul(cloud).mul(0.35).add(star);
  })();
  return material;
}

function createKit(world: World): Kit {
  const time = uniform(0).onRenderUpdate(() => world.time.value);
  const values = createBeamValues(world);
  const surface = createSurface(time);
  const clouds = createClouds(time);
  const atmosphere = createAtmosphere();
  return {
    surface: () => surface,
    clouds: () => clouds,
    atmosphere: () => atmosphere,
    beam: createBeam(values, time),
    particles: createParticles(values, time),
    sky: createSky(),
  };
}

function describeBackend(renderer: WebGPURenderer): Backend {
  if (!("isWebGPUBackend" in renderer.backend)) {
    return {
      name: "WebGL 2",
      detail: "WebGPURenderer on its WebGL 2 backend",
      gpu: describeWebGL(renderer.getContext() as WebGL2RenderingContext),
      samples: SAMPLES,
    };
  }
  const backend = renderer.backend as WebGPUBackend & {
    device: GPUDevice;
    compatibilityMode: boolean;
  };
  const { vendor, architecture, device, description } = backend.device.adapterInfo;
  return {
    name: "WebGPU",
    detail: `WebGPURenderer on its WebGPU backend${
      backend.compatibilityMode ? ", in compatibility mode without antialiasing" : ""
    }`,
    gpu: [vendor, architecture, device, description].filter(Boolean).join(", ") || "Not exposed",
    samples: backend.compatibilityMode ? 0 : SAMPLES,
  };
}

export async function createWebGPUEngine(
  props: CanvasProps,
  forceWebGL: boolean,
): Promise<Engine> {
  const renderer = new WebGPURenderer({
    canvas: props.canvas as HTMLCanvasElement,
    powerPreference: "high-performance",
    // The scene is antialiased in its own target, so the canvas needn't be.
    antialias: false,
    alpha: false,
    forceWebGL,
  });
  // Until this finishes, the backend may still change to WebGL 2.
  await renderer.init();
  // R3F runs the frames, so it also says when a new one starts. Otherwise the
  // renderer counts frames in a loop of its own, and passes draw once per count.
  renderer.frameAutoUpdate = false;

  const backend = describeBackend(renderer);
  return {
    renderer,
    backend,
    createKit,
    createPipeline(scene: Scene, camera: PerspectiveCamera) {
      const scenePass = pass(scene, camera, { samples: backend.samples });
      const color = scenePass.getTextureNode("output");
      const glow = bloom(color, BLOOM.strength, BLOOM.radius, BLOOM.threshold);
      const pipeline = new RenderPipeline(renderer, color.add(glow));
      return () => {
        renderer.updateFrame();
        pipeline.render();
      };
    },
  };
}
