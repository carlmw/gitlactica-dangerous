import type { Vector3 } from "three";
import type { Vector } from "../galaxy/layout";
import type { Ship } from "../galaxy/ships";
import { settings } from "../settings";
import type { CameraGoal } from "./CameraRig";
import { calmFollowView, followView, turnOf } from "./followView";
import { focusOn, overviewOf, type View, viewBetween } from "./views";

type Frame = {
  /** Where the camera is now. */
  view: View;
  ships: Ship[];
  /** Where each ship is drawn, by person id. */
  poses: Map<string, { position: Vector3 }>;
  /** Anything that is replaced when the schedule is. */
  schedule: object;
  /** The width of the canvas divided by its height. */
  aspect: number;
  /** Time since the last frame. */
  seconds: number;
};

/**
 * `length` 0 is a cut. `lead` is how many times faster the camera turns than it
 * moves, so that it can find a ship before it gets there. If it `rides` along with
 * the ship, `from` is measured from where the ship is drawn.
 */
type Flight = { from: View; seconds: number; length: number; lead: number; rides: boolean };

/** The least a view changes by when someone moves the camera. */
const MOVED = 1e-5;

/**
 * Decides where the camera goes. It is told what is on screen and only gives back
 * views, so it can't affect the timing.
 *
 * Call `update` once a frame, then `settled` with where the camera ended up. If
 * it is anywhere else at the next frame, someone has moved it by hand.
 *
 * If it `isCalm`, it cuts from one still view to another and never flies.
 */
export function createCameraMotion(
  positions: Map<string, Vector>,
  { isCalm = false }: { isCalm?: boolean } = {},
) {
  const flightSeconds = isCalm ? 0 : settings.camera.flightSeconds;
  let goal: CameraGoal = { kind: "overview" };
  let nextGoal: CameraGoal | null = goal;
  let hasOpened = false;
  let isByHand = false;
  /** Whether the followed ship was there in the last frame. */
  let wasThere = false;
  let schedule: object | null = null;
  let left: View | null = null;
  let flight: Flight | null = null;
  /** Kept through a goal, so that the camera never swings round. */
  let start: View = { position: [0, 0, 1], target: [0, 0, 0] };

  function viewOf(ship: Ship | undefined, drawnAt: Vector, aspect: number): View {
    if (ship && isCalm) {
      const view = calmFollowView(ship, positions, turnOf(start), aspect);
      return view ?? overviewOf([...positions.values()], aspect);
    }
    if (ship) {
      const view = followView(ship, positions, turnOf(start), aspect);
      return moveView(moveView(view, ship.position, -1), drawnAt, 1);
    }
    const planet = goal.kind === "planet" ? positions.get(goal.repoId) : undefined;
    // A followed ship that isn't in the galaxy will come from outside it.
    return planet ? focusOn(planet, start, aspect) : overviewOf([...positions.values()], aspect);
  }

  return {
    /** Takes the camera back from any manual control. */
    goTo(next: CameraGoal) {
      nextGoal = next;
    },

    /** Gives the new view, or null to leave the camera as it is. */
    update({ view, ships, poses, schedule: current, aspect, seconds }: Frame): View | null {
      if (left && !isSame(left, view)) isByHand = true;
      if (nextGoal && shipIn(nextGoal) !== null && shipIn(nextGoal) === shipIn(goal) && !isByHand) {
        nextGoal = null; // It is already with this ship, or on its way.
      }
      const isNewGoal = nextGoal !== null;
      goal = nextGoal ?? goal;
      nextGoal = null;
      const ship = ships.find(({ person }) => person.id === shipIn(goal));
      const isThere = ship !== undefined;
      const pose = ship && poses.get(ship.person.id);
      const drawnAt: Vector = pose?.position.toArray() ?? ship?.position ?? [0, 0, 0];
      const fly = (length: number, lead = 1) => {
        flight = { from: view, seconds: 0, length, lead, rides: false };
      };
      const shipLead = isThere ? settings.camera.follow.lead : 1;

      if (isNewGoal) {
        isByHand = false;
        start = hasOpened ? view : overviewOf([...positions.values()], aspect);
        // The first view is where the camera starts, so there is no flight to it.
        if (hasOpened) fly(flightSeconds, shipLead);
      } else if (isByHand) {
        flight = null;
      } else if (isThere !== wasThere) {
        fly(flightSeconds, shipLead);
      } else if (isThere && current !== schedule && !isCalm) {
        // The ship moves to its new place in this time, and the camera goes with it.
        const from = moveView(view, drawnAt, -1);
        flight = { from, seconds: 0, length: settings.ships.blendSeconds, lead: 1, rides: true };
      } else if (flight) {
        flight.seconds += seconds;
      }
      hasOpened = true;
      wasThere = isThere;
      schedule = current;

      if (isByHand) return null;
      const to = viewOf(ship, drawnAt, aspect);
      if (!flight) return to;
      const { length, lead, rides } = flight;
      const from = rides ? moveView(flight.from, drawnAt, 1) : flight.from;
      const progress = length === 0 ? 1 : flight.seconds / length;
      if (progress >= 1) flight = null;
      return {
        position: viewBetween(from, to, progress).position,
        target: viewBetween(from, to, progress * lead).target,
      };
    },

    settled(view: View) {
      left = view;
    },
  };
}

/** The person whose ship to follow, if any. */
function shipIn(goal: CameraGoal) {
  return goal.kind === "ship" ? goal.personId : null;
}

function moveView({ position, target }: View, by: Vector, amount: number): View {
  const move = (point: Vector): Vector => [
    point[0] + by[0] * amount,
    point[1] + by[1] * amount,
    point[2] + by[2] * amount,
  ];
  return { position: move(position), target: move(target) };
}

function isSame(a: View, b: View) {
  return (["position", "target"] as const).every((part) =>
    a[part].every((value, axis) => Math.abs(value - (b[part][axis] ?? 0)) < MOVED),
  );
}
