import { ease } from "../ease";
import type { Vector } from "../galaxy/layout";
import type { Ship } from "../galaxy/ships";
import { settings } from "../settings";
import { distanceToFit, type View } from "./views";

const { planetShare, radius, angle, ahead } = settings.camera.follow;

/**
 * The view that follows a ship. It depends only on where the ship is, never on an
 * earlier view, so the camera can't lag behind and lose it. It is as smooth as
 * the ship's own path.
 *
 * `turn` is the direction to look from, in radians around the ship.
 */
export function followView(
  ship: Ship,
  positions: Map<string, Vector>,
  turn: number,
  aspect: number,
): View {
  return viewFromAbove(targetOf(ship, positions), turn, aspect);
}

/**
 * Follows a ship without moving, for people that motion makes ill. It looks at the
 * ship's planet, with the whole orbit in shot. As a jump starts, it cuts to where
 * the ship is going. Null if that isn't a planet.
 */
export function calmFollowView(
  { repoId, headingFor }: Pick<Ship, "repoId" | "headingFor">,
  positions: Map<string, Vector>,
  turn: number,
  aspect: number,
): View | null {
  const planet = positions.get(repoId ?? headingFor ?? "");
  return planet ? viewFromAbove(planet, turn, aspect) : null;
}

function viewFromAbove(target: Vector, turn: number, aspect: number): View {
  const distance = distanceToFit(radius, aspect);
  const rise = (angle * Math.PI) / 180;
  const back = distance * Math.cos(rise);
  return {
    position: [
      target[0] + back * Math.sin(turn),
      target[1] + distance * Math.sin(rise),
      target[2] + back * Math.cos(turn),
    ],
    target,
  };
}

/**
 * In orbit this is between the ship and its planet, which keeps the camera
 * steadier. During a trip it moves to the ship, and then back. In a jump it looks a
 * little ahead, to show where the ship is going.
 */
function targetOf({ position, direction, phase, progress, repoId }: Ship, positions: Map<string, Vector>): Vector {
  if (phase === "jump") {
    const reach = ahead * 16 * (progress * (1 - progress)) ** 2;
    return [position[0] + direction[0] * reach, position[1] + direction[1] * reach, position[2] + direction[2] * reach];
  }
  const planet = repoId === null ? undefined : positions.get(repoId);
  if (!planet) return position;
  const away = phase === "leave" ? progress : phase === "enter" ? 1 - progress : 0;
  const share = planetShare * (1 - ease(away));
  return [
    position[0] + (planet[0] - position[0]) * share,
    position[1] + (planet[1] - position[1]) * share,
    position[2] + (planet[2] - position[2]) * share,
  ];
}

/** The direction a view looks from, for `followView`. */
export function turnOf({ position, target }: View) {
  return Math.atan2(position[0] - target[0], position[2] - target[2]);
}
