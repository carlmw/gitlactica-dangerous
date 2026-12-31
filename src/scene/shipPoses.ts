import { Matrix4, Quaternion, Vector3 } from "three";
import type { Ship } from "../galaxy/ships";
import { settings } from "../settings";

export type ShipPose = { position: Vector3; quaternion: Quaternion };

/**
 * Gives where to draw each ship, by person id. It follows the galaxy exactly,
 * except just after the schedule is replaced, when ships move from where they
 * were on screen to their new places. Going to a date isn't such a change, so
 * ships move at once.
 *
 * Call the result once a frame with the time since the last one, even while
 * playback is paused.
 */
export function createShipPoses() {
  let schedule: object | null = null;
  let shown = new Map<string, ShipPose>();
  let from = new Map<string, ShipPose>();
  let seconds = 0;

  return function update(ships: Ship[], current: object, frameSeconds: number) {
    if (current === schedule) {
      seconds += frameSeconds;
    } else {
      from = shown;
      seconds = 0;
      schedule = current;
    }
    const progress = Math.min(seconds / settings.ships.blendSeconds, 1);
    const share = progress * progress * (3 - 2 * progress);

    shown = new Map(
      ships.map((ship) => {
        const pose = poseOf(ship);
        const start = from.get(ship.person.id);
        if (start && share < 1) {
          pose.position.lerpVectors(start.position, pose.position, share);
          pose.quaternion = start.quaternion.clone().slerp(pose.quaternion, share);
        }
        return [ship.person.id, pose];
      }),
    );
    return shown;
  };
}

/** Ships are modelled with their nose towards +z and their top towards +y. */
function poseOf({ position, direction, up }: Ship): ShipPose {
  const nose = new Vector3(...direction);
  const top = new Vector3(...up);
  const side = new Vector3().crossVectors(top, nose);
  return {
    position: new Vector3(...position),
    quaternion: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(side, top, nose)),
  };
}

/** How many times its own length a ship is drawn. */
export function stretchOf({ phase, progress }: Ship) {
  if (phase !== "jump") return 1;
  return 1 + (settings.ships.jumpStretch - 1) * Math.sin(Math.PI * progress);
}
