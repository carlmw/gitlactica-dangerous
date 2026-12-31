// The baseline: WebGLRenderer with GLSL. engine-webgpu.ts has the same shaders
// in TSL, in the same order. Change both together.
import {
  AdditiveBlending,
  BackSide,
  DoubleSide,
  HalfFloatType,
  MeshStandardMaterial,
  type PerspectiveCamera,
  type Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import {
  AIR_HEIGHT,
  BLOOM,
  type CanvasProps,
  describeWebGL,
  type Engine,
  type Kit,
  SAMPLES,
} from "./kit";
import { LIGHT, type Planet, type World } from "./world";

const noise = /* glsl */ `
vec3 hash33(vec3 p) {
  vec3 q = fract(p * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yxx) * q.zyx);
}

float corner(vec3 cell, vec3 local, vec3 c) {
  return dot(hash33(cell + c) * 2.0 - 1.0, local - c);
}

float noise3(vec3 p) {
  vec3 cell = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float x00 = mix(corner(cell, f, vec3(0, 0, 0)), corner(cell, f, vec3(1, 0, 0)), u.x);
  float x10 = mix(corner(cell, f, vec3(0, 1, 0)), corner(cell, f, vec3(1, 1, 0)), u.x);
  float x01 = mix(corner(cell, f, vec3(0, 0, 1)), corner(cell, f, vec3(1, 0, 1)), u.x);
  float x11 = mix(corner(cell, f, vec3(0, 1, 1)), corner(cell, f, vec3(1, 1, 1)), u.x);
  return mix(mix(x00, x10, u.y), mix(x01, x11, u.y), u.z);
}

float fbm2(vec3 p) {
  return noise3(p) * 0.5 + noise3(p * 2.03 + 17.1) * 0.25;
}

float fbm3(vec3 p) {
  return fbm2(p) + noise3(p * 4.12 + 31.7) * 0.125;
}

float fbm5(vec3 p) {
  return fbm3(p) + noise3(p * 8.36 + 5.3) * 0.0625 + noise3(p * 16.9 + 11.9) * 0.03125;
}

float cloudCover(vec3 p, vec3 offset, float time) {
  vec3 q = p * 2.2 + offset + vec3(time * 0.02, 0.0, time * 0.01);
  float swirl = fbm2(q * 0.8);
  return smoothstep(-0.06, 0.24, fbm3(q + swirl * 1.6));
}
`;

const planetUniforms = /* glsl */ `
uniform float uTime;
uniform vec3 uOffset;
uniform vec3 uLocalLight;
uniform float uSeaLevel;
uniform vec3 uSea;
uniform vec3 uLand;
uniform vec3 uPeak;
varying vec3 vUnit;
`;

function planetMaterial(
  world: World,
  planet: Planet,
  kind: string,
  parameters: ConstructorParameters<typeof MeshStandardMaterial>[0],
  parts: { color: string; normal?: string },
) {
  const material = new MeshStandardMaterial(parameters);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uTime: world.time,
      uOffset: { value: planet.offset },
      uLocalLight: { value: planet.localLight },
      uSeaLevel: { value: planet.seaLevel },
      uSea: { value: planet.sea },
      uLand: { value: planet.land },
      uPeak: { value: planet.peak },
    });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vUnit;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvUnit = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nuniform mat3 normalMatrix;\n${planetUniforms}${noise}`,
      )
      .replace("#include <color_fragment>", parts.color)
      .replace(
        "#include <roughnessmap_fragment>",
        parts.normal ? "float roughnessFactor = surfaceRoughness;" : "$&",
      )
      .replace("#include <normal_fragment_maps>", parts.normal ?? "$&");
  };
  // Without this, three.js would give every material the first one's shader.
  material.customProgramCacheKey = () => kind;
  return material;
}

const surfaceColor = /* glsl */ `
vec3 unit = normalize(vUnit);
vec3 p = unit * 1.7 + uOffset;
p += fbm2(p * 0.9) * vec3(1.1, -0.9, 0.7);
float height = fbm5(p);
float land = smoothstep(uSeaLevel - 0.01, uSeaLevel + 0.02, height);

vec3 tangent = normalize(cross(unit, vec3(0.0, 1.0, 0.001)));
vec3 bitangent = cross(unit, tangent);
float slopeX = fbm5(p + tangent * 0.012) - height;
float slopeY = fbm5(p + bitangent * 0.012) - height;
vec3 bumped = normalize(unit - (tangent * slopeX + bitangent * slopeY) * 14.0 * land);

float moisture = fbm2(p * 2.6 + 9.2);
vec3 ground = mix(uLand, uLand * vec3(1.5, 1.25, 0.8), smoothstep(-0.15, 0.2, moisture));
ground = mix(ground, uPeak, smoothstep(0.12, 0.32, height - uSeaLevel));
ground = mix(ground, vec3(0.85, 0.9, 0.95), smoothstep(0.78, 0.9, abs(unit.y) + height * 0.4));
vec3 surface = mix(uSea, ground, land);

float shade = cloudCover(unit + uLocalLight * 0.03, uOffset, uTime);
diffuseColor.rgb = surface * (1.0 - shade * 0.55);
float surfaceRoughness = mix(0.3, 0.92, land);
`;

const atmosphereVertex = /* glsl */ `
varying vec3 vWorld;
varying vec3 vCentre;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vCentre = modelMatrix[3].xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const atmosphereFragment = /* glsl */ `
uniform float uRadius;
uniform vec3 uAir;
uniform vec3 uLight;
varying vec3 vWorld;
varying vec3 vCentre;
void main() {
  // Distances here are in planet radiuses.
  vec3 origin = (cameraPosition - vCentre) / uRadius;
  vec3 ray = normalize(vWorld - cameraPosition);
  float b = dot(origin, ray);
  float c = dot(origin, origin);
  float outer = sqrt(max(b * b - c + ${(AIR_HEIGHT * AIR_HEIGHT).toFixed(6)}, 0.0));
  float inner = b * b - c + 1.0;
  float near = -b - outer;
  float far = inner > 0.0 ? -b - sqrt(max(inner, 0.0)) : -b + outer;
  float stride = (far - near) / 6.0;
  float glow = 0.0;
  for (int i = 0; i < 6; i++) {
    vec3 at = origin + ray * (near + stride * (float(i) + 0.5));
    float height = length(at);
    float lit = smoothstep(-0.25, 0.4, dot(at / height, uLight));
    glow += exp((1.0 - height) * 28.0) * lit * stride;
  }
  float forward = pow(max(dot(ray, uLight), 0.0), 4.0);
  gl_FragColor = vec4(uAir * glow * (3.2 + forward * 5.0), 1.0);
}
`;

const beamVertex = (count: number) => /* glsl */ `
uniform vec3 uStarts[${count}];
uniform vec3 uEnds[${count}];
uniform vec3 uColors[${count}];
varying vec2 vPlace;
varying float vSpan;
varying float vWay;
varying vec3 vColor;
void main() {
  vec3 start = uStarts[gl_InstanceID];
  vec3 end = uEnds[gl_InstanceID];
  vec3 centre = mix(start, end, uv.x);
  vec3 side = normalize(cross(end - start, cameraPosition - centre));
  vPlace = uv;
  vSpan = distance(start, end);
  vWay = gl_InstanceID % 2 == 0 ? 1.0 : -1.0;
  vColor = uColors[gl_InstanceID];
  vec3 world = centre + side * (uv.y - 0.5) * 0.5;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const beamFragment = /* glsl */ `
uniform float uTime;
varying vec2 vPlace;
varying float vSpan;
varying float vWay;
varying vec3 vColor;
void main() {
  float across = abs(vPlace.y - 0.5) * 2.0;
  float core = exp(-across * across * 60.0);
  float halo = exp(-across * across * 9.0) * (1.0 - across);
  float wave = 0.5 + 0.5 * sin(vPlace.x * vSpan * 5.0 - uTime * vWay * 14.0);
  float pulse = 0.35 + pow(wave, 4.0) * 1.4;
  gl_FragColor = vec4(vColor * (core * 5.0 + halo * 0.9) * pulse + core * pulse, 1.0);
}
`;

const particleVertex = (count: number) => /* glsl */ `
attribute vec4 aSeed;
attribute float aBeam;
uniform float uTime;
uniform vec3 uStarts[${count}];
uniform vec3 uEnds[${count}];
uniform vec3 uColors[${count}];
varying vec2 vCorner;
varying vec3 vColor;
void main() {
  int beam = int(aBeam + 0.5);
  vec3 start = uStarts[beam];
  vec3 end = uEnds[beam];
  float way = beam % 2 == 0 ? 1.0 : -1.0;
  float along = fract(aSeed.x + uTime * way * (0.35 + aSeed.w * 0.3));
  vec3 ahead = normalize(end - start);
  vec3 side = normalize(cross(ahead, vec3(0.13, 1.0, 0.07)));
  vec3 up = cross(ahead, side);
  float angle = aSeed.y * 6.2831853 + uTime * 1.5;
  float spread = 0.06 + aSeed.z * 0.3;
  vec3 world = mix(start, end, along) + (side * cos(angle) + up * sin(angle)) * spread;
  vec4 view = viewMatrix * vec4(world, 1.0);
  view.xy += (uv - 0.5) * (0.03 + aSeed.w * 0.05);
  vCorner = uv - 0.5;
  vColor = uColors[beam] * (2.0 + aSeed.w * 4.0);
  gl_Position = projectionMatrix * view;
}
`;

const particleFragment = /* glsl */ `
varying vec2 vCorner;
varying vec3 vColor;
void main() {
  gl_FragColor = vec4(vColor * (1.0 - smoothstep(0.0, 0.5, length(vCorner))), 1.0);
}
`;

const skyVertex = /* glsl */ `
varying vec3 vUnit;
void main() {
  vUnit = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const skyFragment = /* glsl */ `
varying vec3 vUnit;
${noise}
void main() {
  vec3 ray = normalize(vUnit);
  vec3 cell = floor(ray * 170.0);
  vec3 random = hash33(cell);
  float spot = 1.0 - smoothstep(0.0, 0.35, length(fract(ray * 170.0) - 0.5));
  float star = step(0.985, random.x) * spot * (0.4 + random.y * 3.0);
  float cloud = smoothstep(0.0, 0.45, fbm3(ray * 2.4 + 3.7));
  vec3 color = mix(vec3(0.03, 0.05, 0.12), vec3(0.12, 0.04, 0.09), random.z * 0.1 + cloud * 0.6);
  gl_FragColor = vec4(color * cloud * 0.35 + star, 1.0);
}
`;

function createKit(world: World): Kit {
  const count = world.beams.length;
  const beamUniforms = {
    uTime: world.time,
    uStarts: { value: world.beamStarts },
    uEnds: { value: world.beamEnds },
    uColors: { value: world.beamColors },
  };
  const glowing = { transparent: true, depthWrite: false, blending: AdditiveBlending };
  return {
    surface: (planet) =>
      planetMaterial(world, planet, "surface", { metalness: 0 }, {
        color: surfaceColor,
        normal: "normal = normalize(normalMatrix * bumped);",
      }),
    clouds: (planet) =>
      planetMaterial(
        world,
        planet,
        "clouds",
        { metalness: 0, roughness: 1, transparent: true, depthWrite: false },
        { color: "diffuseColor.a = cloudCover(normalize(vUnit), uOffset, uTime) * 0.92;" },
      ),
    atmosphere: (planet) =>
      new ShaderMaterial({
        ...glowing,
        vertexShader: atmosphereVertex,
        fragmentShader: atmosphereFragment,
        uniforms: {
          uRadius: { value: planet.radius },
          uAir: { value: planet.air },
          uLight: { value: LIGHT },
        },
      }),
    beam: new ShaderMaterial({
      ...glowing,
      side: DoubleSide,
      forceSinglePass: true,
      vertexShader: beamVertex(count),
      fragmentShader: beamFragment,
      uniforms: beamUniforms,
    }),
    particles: new ShaderMaterial({
      ...glowing,
      vertexShader: particleVertex(count),
      fragmentShader: particleFragment,
      uniforms: beamUniforms,
    }),
    sky: new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      vertexShader: skyVertex,
      fragmentShader: skyFragment,
    }),
  };
}

export function createWebGLEngine(props: CanvasProps): Engine {
  // The scene is antialiased in its own target, so the canvas needn't be.
  const renderer = new WebGLRenderer({
    canvas: props.canvas as HTMLCanvasElement,
    powerPreference: "high-performance",
    alpha: false,
    antialias: false,
  });
  return {
    renderer,
    backend: {
      name: "WebGL 2",
      detail: "WebGLRenderer",
      gpu: describeWebGL(renderer.getContext() as WebGL2RenderingContext),
      samples: SAMPLES,
    },
    createKit,
    createPipeline(scene: Scene, camera: PerspectiveCamera) {
      const size = renderer.getDrawingBufferSize(new Vector2());
      const target = new WebGLRenderTarget(size.x, size.y, {
        type: HalfFloatType,
        samples: SAMPLES,
      });
      const composer = new EffectComposer(renderer, target);
      composer.setPixelRatio(1);
      composer.addPass(new RenderPass(scene, camera));
      composer.addPass(
        new UnrealBloomPass(size, BLOOM.strength, BLOOM.radius, BLOOM.threshold),
      );
      composer.addPass(new OutputPass());
      return () => composer.render();
    },
  };
}
