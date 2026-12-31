import { type Camera, Ray, Sphere, Vector3 } from "three";
import type { Vector } from "../galaxy/layout";
import { settings } from "../settings";

type Drawn = {
  ships: { person: { id: string }; position: Vector }[];
  planets: { position: Vector; radius: number }[];
};

/**
 * The person whose ship a press chooses, if any. A press near a ship is enough,
 * unless it is on a planet: then it has to be on the ship itself.
 *
 * `pointer` goes from -1 to 1 across the picture, and up it. `size` is in pixels.
 */
export function pickShip(
  pointer: { x: number; y: number },
  { ships, planets }: Drawn,
  camera: Camera,
  size: { width: number; height: number },
): string | null {
  const eye = new Vector3().setFromMatrixPosition(camera.matrixWorld);
  const spheres = planets.map(({ position, radius }) => new Sphere(new Vector3(...position), radius));
  const isBlocked = (place: Vector3) => {
    const ray = new Ray(eye, place.clone().sub(eye).normalize());
    const hit = new Vector3();
    return spheres.some(
      (sphere) => ray.intersectSphere(sphere, hit) && hit.distanceTo(eye) < place.distanceTo(eye),
    );
  };
  const isOnPlanet = isBlocked(new Vector3(pointer.x, pointer.y, 1).unproject(camera));
  const pixelsAway = (place: Vector3) => {
    const { x, y } = place.clone().project(camera);
    return Math.hypot(((x - pointer.x) * size.width) / 2, ((y - pointer.y) * size.height) / 2);
  };

  let picked: string | null = null;
  let nearest: number = settings.camera.shipClickPixels;
  for (const { person, position } of ships) {
    const place = new Vector3(...position);
    // Things behind the camera can also land inside the picture.
    if (place.clone().applyMatrix4(camera.matrixWorldInverse).z >= 0) continue;
    const pixels = pixelsAway(place);
    if (pixels > nearest || isBlocked(place)) continue;
    if (isOnPlanet && pixels > halfLength(place, camera, size.height)) continue;
    nearest = pixels;
    picked = person.id;
  }
  return picked;
}

/** Half of a ship's length in pixels, seen from the side. */
function halfLength(place: Vector3, camera: Camera, height: number) {
  const middle = place.clone().applyMatrix4(camera.matrixWorldInverse);
  const end = middle.clone().setY(middle.y + settings.ships.length / 2);
  const [from, to] = [middle, end].map((point) => point.applyMatrix4(camera.projectionMatrix).y);
  return (((to ?? 0) - (from ?? 0)) * height) / 2;
}
