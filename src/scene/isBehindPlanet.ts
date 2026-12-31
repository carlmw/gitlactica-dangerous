import type { Vector } from "../galaxy/layout";

/** Whether a planet hides this point from the camera. */
export function isBehindPlanet(
  point: Vector,
  camera: Vector,
  planets: { position: Vector; radius: number }[],
) {
  const [dx, dy, dz] = [point[0] - camera[0], point[1] - camera[1], point[2] - camera[2]];
  const length = Math.hypot(dx, dy, dz);
  return planets.some(({ position, radius }) => {
    const [x, y, z] = [position[0] - camera[0], position[1] - camera[1], position[2] - camera[2]];
    // How far along the line of sight it passes closest to the planet's centre.
    const along = (x * dx + y * dy + z * dz) / length;
    if (along <= 0 || along >= length - radius / 2) return false;
    return x * x + y * y + z * z - along * along < radius * radius;
  });
}
