import { Matrix4, Quaternion, Vector3 } from "three";
import { ease } from "../ease";
import type { Vector } from "../galaxy/layout";
import type { Ship } from "../galaxy/ships";
import { settings } from "../settings";
import { type Blend, createBlend } from "./shipBlend";

export type ShipPose = { position: Vector3; quaternion: Quaternion };

/** A ship on its way to a new place, and how it was turned from the way it should face. */
type Move = { blend: Blend; turned: Quaternion };

/**
 * Gives where to draw each ship, by person id. It follows the galaxy exactly,
 * except just after the schedule is replaced, when ships move from where they
 * were on screen to their new places. Going to a date isn't such a change, so
 * ships move at once.
 *
 * Call the result once a frame with the time since the last one, even while
 * playback is paused.
 */
export function createShipPoses(positions: ReadonlyMap<string, Vector>) {
  const planets = [...positions.values()].map((position) => new Vector3(...position));
  let schedule: object | null = null;
  let shown = new Map<string, ShipPose>();
  let moves = new Map<string, Move>();
  let seconds = 0;

  return function update(ships: Ship[], current: object, frameSeconds: number) {
    const isNew = current !== schedule;
    seconds = isNew ? 0 : seconds + frameSeconds;
    schedule = current;
    const share = ease(Math.min(seconds / settings.ships.blendSeconds, 1));

    const next = new Map<string, ShipPose>();
    // A ship that is out of sight for a while has nowhere to move from when it's back.
    const moving = new Map<string, Move>();
    for (const ship of ships) {
      const id = ship.person.id;
      const pose = poseOf(ship);
      const start = shown.get(id);
      const move = isNew ? start && moveBetween(start, pose, planets, ship) : moves.get(id);
      if (move && share < 1) {
        moving.set(id, move);
        pose.position = move.blend(pose.position, share);
        pose.quaternion.multiply(move.turned.clone().slerp(NOT_TURNED, share));
      }
      next.set(id, pose);
    }
    moves = moving;
    shown = next;
    return shown;
  };
}

const NOT_TURNED = new Quaternion();

/** The turn is measured once. The short way round could change as the ship turns. */
function moveBetween(from: ShipPose, to: ShipPose, planets: Vector3[], { jump }: Ship): Move {
  // A jumping ship goes a long way meanwhile, either way.
  const later = jump ? [jump.start, jump.end].map((end) => new Vector3(...end)) : [];
  return {
    blend: createBlend(from.position, to.position, planets, later),
    turned: to.quaternion.clone().invert().multiply(from.quaternion),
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
