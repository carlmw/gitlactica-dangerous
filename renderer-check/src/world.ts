import {
  Color,
  type InstancedMesh,
  Matrix4,
  type Object3D,
  type PerspectiveCamera,
  Quaternion,
  CatmullRomCurve3,
  Vector3,
} from "three";
import { MEASURE_SECONDS } from "./measure";
import { LOADS, type Load } from "./options";

export type Planet = {
  position: Vector3;
  radius: number;
  /** Moves the planet to its own part of the noise. */
  offset: Vector3;
  seaLevel: number;
  sea: Color;
  land: Color;
  peak: Color;
  air: Color;
  spin: number;
  /** The direction of the light in the planet's own space. */
  localLight: Vector3;
};

type Ship = {
  planet: Planet;
  orbit: number;
  across: Vector3;
  up: Vector3;
  phase: number;
  speed: number;
  color: Color;
};

type Beam = { ship: number; target: Planet };

export type World = {
  /** Shared with the shaders, which read it on every frame. */
  time: { value: number };
  planets: Planet[];
  ships: Ship[];
  beams: Beam[];
  beamStarts: Vector3[];
  beamEnds: Vector3[];
  beamColors: Vector3[];
  cameraPath: CatmullRomCurve3;
  lookPath: CatmullRomCurve3;
};

/** Points from the scene towards the light. */
export const LIGHT = new Vector3(0.75, 0.35, 0.55).normalize();
export const LIGHT_COLOR = new Color(1, 0.93, 0.82);
export const PARTICLES_PER_BEAM = 400;
export const SHIP_SIZE = 0.35;

const LANGUAGES = ["#3178c6", "#f1e05a", "#dea584", "#00add8", "#701516", "#41b883"];
const UP = new Vector3(0, 1, 0);

/** A small seeded random number generator (mulberry32). */
export function seededRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makePlanets(count: number): Planet[] {
  const random = seededRandom(188);
  const planets: Planet[] = [];
  while (planets.length < count) {
    const angle = random() * Math.PI * 2;
    // The square root spreads the planets evenly over the disc.
    const distance = 8 + Math.sqrt(random()) * 52;
    const position = new Vector3(
      Math.cos(angle) * distance,
      (random() - 0.5) * 20,
      Math.sin(angle) * distance,
    );
    const radius = 1.4 + random() * 2.2;
    const clear = planets.every(
      (other) => other.position.distanceTo(position) > (other.radius + radius) * 1.8,
    );
    if (!clear) continue;
    const hue = random();
    planets.push({
      position,
      radius,
      offset: new Vector3(random(), random(), random()).multiplyScalar(40),
      seaLevel: -0.12 + random() * 0.2,
      sea: new Color().setHSL(hue, 0.6, 0.12),
      land: new Color().setHSL(hue + 0.3 + random() * 0.2, 0.35, 0.28),
      peak: new Color().setHSL(hue + 0.1, 0.15, 0.75),
      air: new Color().setHSL(hue, 0.75, 0.6),
      spin: 0.03 + random() * 0.05,
      localLight: new Vector3(),
    });
  }
  return planets;
}

function makeShips(count: number, planets: Planet[]): Ship[] {
  const random = seededRandom(9);
  return Array.from({ length: count }, (_, i) => {
    const planet = planets[i % planets.length] as Planet;
    const normal = new Vector3(random() - 0.5, 1, random() - 0.5).normalize();
    const across = new Vector3(1, 0, 0).cross(normal).normalize();
    return {
      planet,
      orbit: planet.radius * (1.45 + random() * 0.35),
      across,
      up: new Vector3().crossVectors(normal, across),
      phase: random() * Math.PI * 2,
      speed: 0.25 + random() * 0.2,
      color: new Color().setHSL(random(), 0.25, 0.6),
    };
  });
}

/** Passes close to two planets, between two wide views. */
function makeCameraPaths(planets: Planet[]) {
  const [first, second] = [...planets].sort((a, b) => b.radius - a.radius) as [
    Planet,
    Planet,
  ];
  const near = (planet: Planet, distance: number, turn: number) => {
    // From the light's side, so most of the planet in view is lit.
    const side = new Vector3(LIGHT.x, 0.25, LIGHT.z).normalize().applyAxisAngle(UP, turn);
    return side.multiplyScalar(planet.radius * distance).add(planet.position);
  };
  const centre = new Vector3();
  const wide = new Vector3(45, 42, 78);
  return {
    cameraPath: new CatmullRomCurve3(
      [wide, near(first, 2.1, 0.7), new Vector3(20, 30, 34), near(second, 2.1, 0.8)],
      true,
    ),
    lookPath: new CatmullRomCurve3(
      [centre, first.position, centre, second.position],
      true,
    ),
  };
}

export function makeWorld(load: Load): World {
  const counts = LOADS[load];
  const planets = makePlanets(counts.planets);
  const beams = Array.from({ length: counts.beams }, (_, i) => ({
    ship: i,
    // Every third beam is a long-range shot at another planet.
    target: planets[(i % 3 === 2 ? i + 1 : i) % planets.length] as Planet,
  }));
  return {
    time: { value: 0 },
    planets,
    ships: makeShips(counts.ships, planets),
    beams,
    beamStarts: beams.map(() => new Vector3()),
    beamEnds: beams.map(() => new Vector3()),
    beamColors: beams.map((_, i) => {
      const color = new Color(LANGUAGES[i % LANGUAGES.length]);
      return new Vector3(color.r, color.g, color.b);
    }),
    ...makeCameraPaths(planets),
  };
}

function shipPosition(ship: Ship, time: number, out: Vector3) {
  const angle = ship.phase + time * ship.speed;
  return out
    .copy(ship.planet.position)
    .addScaledVector(ship.across, Math.cos(angle) * ship.orbit)
    .addScaledVector(ship.up, Math.sin(angle) * ship.orbit);
}

const here = new Vector3();
const ahead = new Vector3();
const outward = new Vector3();
const matrix = new Matrix4();
const rotation = new Quaternion();
const size = new Vector3(SHIP_SIZE, SHIP_SIZE, SHIP_SIZE);

export function planetAngle(planet: Planet, time: number) {
  return planet.spin * time;
}

/** Works out everything that moves. The same time always gives the same scene. */
export function updateWorld(world: World, time: number) {
  world.time.value = time;
  for (const planet of world.planets) {
    planet.localLight.copy(LIGHT).applyAxisAngle(UP, -planetAngle(planet, time));
  }
  world.beams.forEach((beam, i) => {
    const start = shipPosition(world.ships[beam.ship] as Ship, time, world.beamStarts[i] as Vector3);
    const { position, radius } = beam.target;
    (world.beamEnds[i] as Vector3)
      .subVectors(start, position)
      .setLength(radius)
      .add(position);
  });
}

export function placePlanets(world: World, group: Object3D) {
  world.planets.forEach((planet, i) => {
    const object = group.children[i];
    if (object) object.rotation.y = planetAngle(planet, world.time.value);
  });
}

export function placeShips(world: World, meshes: readonly InstancedMesh[]) {
  world.ships.forEach((ship, i) => {
    const time = world.time.value;
    shipPosition(ship, time, here);
    shipPosition(ship, time + 0.05, ahead);
    outward.subVectors(here, ship.planet.position).normalize();
    // Matrix4.lookAt points +Z from its second argument to its first.
    rotation.setFromRotationMatrix(matrix.lookAt(ahead, here, outward));
    matrix.compose(here, rotation, size);
    for (const mesh of meshes) mesh.setMatrixAt(i, matrix);
  });
  for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
}

export function placeCamera(world: World, camera: PerspectiveCamera) {
  const along = (world.time.value / MEASURE_SECONDS) % 1;
  // getPoint reaches each control point at an even share of the time.
  world.cameraPath.getPoint(along, camera.position);
  camera.lookAt(world.lookPath.getPoint(along, ahead));
}
