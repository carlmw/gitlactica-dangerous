import { addEffect, Canvas, useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  BoxGeometry,
  type BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  type DirectionalLight,
  type Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type PerspectiveCamera,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  AIR_HEIGHT,
  type Backend,
  type CanvasProps,
  CLOUD_HEIGHT,
  createEngine,
  type Engine,
} from "./kit";
import { advanceRun, finishFrame, type Run } from "./measure";
import type { Load, Mode } from "./options";
import {
  LIGHT,
  LIGHT_COLOR,
  makeWorld,
  PARTICLES_PER_BEAM,
  placeCamera,
  placePlanets,
  placeShips,
  seededRandom,
  updateWorld,
  type World,
} from "./world";

/** A stand-in for the ship model, with about 6,000 triangles. */
export function makeShipGeometry() {
  const parts: BufferGeometry[] = [
    new SphereGeometry(0.5, 48, 24).scale(0.55, 0.4, 2),
    new SphereGeometry(0.25, 24, 16).scale(0.8, 0.7, 1.6).translate(0, 0.18, 0.35),
    new BoxGeometry(2.2, 0.05, 0.6, 12, 2, 6).translate(0, 0, -0.3),
    new BoxGeometry(0.05, 0.6, 0.5, 2, 6, 6).translate(0, 0.35, -0.6),
  ];
  for (const x of [-0.7, 0.7]) {
    parts.push(
      new CylinderGeometry(0.16, 0.2, 1.1, 32, 4).rotateX(Math.PI / 2).translate(x, 0, -0.4),
      new TorusGeometry(0.19, 0.04, 12, 32).translate(x, 0, -0.95),
    );
  }
  return mergeGeometries(parts);
}

export function makeEngineGlowGeometry() {
  return mergeGeometries(
    [-0.7, 0.7].map((x) =>
      new ConeGeometry(0.15, 0.7, 16, 1, true).rotateX(-Math.PI / 2).translate(x, 0, -1.3),
    ),
  );
}

function instancedQuad(count: number) {
  const quad = new PlaneGeometry();
  const geometry = new InstancedBufferGeometry();
  geometry.setIndex(quad.getIndex());
  geometry.setAttribute("position", quad.getAttribute("position"));
  geometry.setAttribute("uv", quad.getAttribute("uv"));
  geometry.instanceCount = count;
  return geometry;
}

function makeParticleGeometry(beams: number) {
  const count = beams * PARTICLES_PER_BEAM;
  const random = seededRandom(30);
  const seeds = Float32Array.from({ length: count * 4 }, random);
  const owners = Float32Array.from({ length: count }, (_, i) => i % beams);
  const geometry = instancedQuad(count);
  geometry.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 4));
  geometry.setAttribute("aBeam", new InstancedBufferAttribute(owners, 1));
  return geometry;
}

function makeShips(world: World) {
  const count = world.ships.length;
  const hull = new InstancedMesh(
    makeShipGeometry(),
    new MeshStandardMaterial({ metalness: 0.45, roughness: 0.4 }),
    count,
  );
  world.ships.forEach((ship, i) => hull.setColorAt(i, ship.color));
  hull.castShadow = true;
  hull.receiveShadow = true;
  const flame = new InstancedMesh(
    makeEngineGlowGeometry(),
    new MeshBasicMaterial({ color: LIGHT_COLOR.clone().setRGB(1.5, 4, 9) }),
    count,
  );
  // Their bounds would have to be worked out again whenever a ship moved.
  hull.frustumCulled = false;
  flame.frustumCulled = false;
  return [hull, flame] as const;
}

export function Galaxy({ engine, world }: { engine: Engine; world: World }) {
  const planets = useRef<Group>(null);
  const light = useRef<DirectionalLight>(null);
  const kit = useMemo(() => engine.createKit(world), [engine, world]);
  const ships = useMemo(() => makeShips(world), [world]);
  const shapes = useMemo(
    () => ({
      surface: new SphereGeometry(1, 96, 64),
      clouds: new SphereGeometry(1, 64, 48),
      air: new SphereGeometry(1, 48, 32),
      sky: new SphereGeometry(900, 32, 24),
      sun: new SphereGeometry(22, 32, 24),
      beams: instancedQuad(world.beams.length),
      particles: makeParticleGeometry(world.beams.length),
    }),
    [world],
  );

  useFrame(() => {
    if (planets.current) placePlanets(world, planets.current);
    placeShips(world, ships);
  });

  useLayoutEffect(() => {
    const shadow = light.current?.shadow;
    if (!shadow) return;
    shadow.mapSize.set(4096, 4096);
    shadow.camera.left = shadow.camera.bottom = -72;
    shadow.camera.right = shadow.camera.top = 72;
    shadow.camera.near = 1;
    shadow.camera.far = 240;
    shadow.camera.updateProjectionMatrix();
    shadow.bias = -0.0005;
    shadow.normalBias = 0.05;
  }, []);

  return (
    <>
      <directionalLight
        ref={light}
        castShadow
        position={LIGHT.clone().multiplyScalar(120)}
        color={LIGHT_COLOR}
        intensity={4}
      />
      <hemisphereLight args={["#3a4a70", "#0a0a14", 0.25]} />
      <mesh
        geometry={shapes.sun}
        position={LIGHT.clone().multiplyScalar(700)}
        material={useMemo(
          () => new MeshBasicMaterial({ color: LIGHT_COLOR.clone().multiplyScalar(14) }),
          [],
        )}
      />
      {/* Drawn after the other opaque objects, so hidden sky costs nothing. */}
      <mesh geometry={shapes.sky} material={kit.sky} renderOrder={1} />
      <group ref={planets}>
        {world.planets.map((planet, i) => (
          <group key={i} position={planet.position} scale={planet.radius}>
            <mesh
              castShadow
              receiveShadow
              geometry={shapes.surface}
              material={kit.surface(planet)}
              userData={planet}
            />
            <mesh
              receiveShadow
              scale={CLOUD_HEIGHT}
              geometry={shapes.clouds}
              material={kit.clouds(planet)}
              userData={planet}
            />
            <mesh
              scale={AIR_HEIGHT}
              geometry={shapes.air}
              material={kit.atmosphere(planet)}
              userData={planet}
              renderOrder={1}
            />
          </group>
        ))}
      </group>
      {ships.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
      <mesh
        geometry={shapes.beams}
        material={kit.beam}
        frustumCulled={false}
        renderOrder={2}
      />
      <mesh
        geometry={shapes.particles}
        material={kit.particles}
        frustumCulled={false}
        renderOrder={2}
      />
    </>
  );
}

/** Works out the time to draw before anything else runs. */
function nextTime(run: Run, still: number | null, timestamp: number) {
  const time = advanceRun(run, timestamp);
  return still ?? time;
}

type DirectorProps = {
  engine: Engine;
  world: World;
  run: Run;
  still: number | null;
  onDone: () => void;
};

/** Draws every frame and records how long it took. */
export function Director({ engine, world, run, still, onDone }: DirectorProps) {
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const draw = useMemo(() => engine.createPipeline(scene, camera), [engine, scene, camera]);
  const canvas = useThree((state) => state.gl.domElement);
  const timestamp = useRef(0);
  const began = useRef(0);

  useEffect(
    () =>
      addEffect((time) => {
        timestamp.current = time;
      }),
    [],
  );

  // Runs first, so that everything in this frame uses the same time.
  useFrame(() => {
    began.current = performance.now();
    const before = run.phase;
    updateWorld(world, nextTime(run, still, timestamp.current));
    placeCamera(world, camera);
    if (before !== "done" && run.phase === "done") onDone();
  }, -1);

  // A positive priority stops R3F drawing the scene itself.
  useFrame(() => {
    draw();
    finishFrame(run, performance.now() - began.current, canvas);
  }, 1);

  return null;
}

type StageProps = {
  mode: Mode;
  load: Load;
  dpr: number;
  still: number | null;
  run: Run;
  onReady: (backend: Backend) => void;
  onDone: () => void;
};

export function Stage({ mode, load, dpr, still, run, onReady, onDone }: StageProps) {
  const [engine, setEngine] = useState<Engine | null>(null);
  const world = useMemo(() => makeWorld(load), [load]);

  const createRenderer = useCallback(
    async (props: CanvasProps) => {
      const created = await createEngine(mode, props);
      setEngine(created);
      return created.renderer;
    },
    [mode],
  );

  useEffect(() => {
    if (engine) onReady(engine.backend);
  }, [engine, onReady]);

  return (
    <Canvas
      gl={createRenderer}
      dpr={dpr}
      // R3F's default, "soft", was removed from three.js and logs a warning.
      shadows="percentage"
      camera={{ fov: 45, near: 0.1, far: 2000 }}
      // Measures the layout size, which the CSS scale on the page doesn't change.
      resize={{ offsetSize: true }}
    >
      {engine && (
        <>
          <Galaxy engine={engine} world={world} />
          <Director engine={engine} world={world} run={run} still={still} onDone={onDone} />
        </>
      )}
    </Canvas>
  );
}
